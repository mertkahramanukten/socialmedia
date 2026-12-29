// Tek bir hesabın verisini toplayıp veritabanına yazar.
import { PlatformHatasi, type HesapOzeti, type Izin, type Platform, type Toplama } from "./turler.ts";
import { youtubeTopla } from "./youtube.ts";
import { tiktokIzinYenile, tiktokTopla } from "./tiktok.ts";
import { instagramIzinYenile, instagramTopla } from "./instagram.ts";
import { KullaniciHatasi, tiktokAyari, youtubeAnahtari, type Db } from "./sunucu.ts";

export interface HesapSatiri { id: string; platform: Platform; harici_id: string }
export type Sonuc = "basarili" | "hatali" | "atlanan";

const DAKIKA = 60_000;
const GUN = 24 * 60 * DAKIKA;

/** Yanıt vermeyen platform bütün güncellemeyi bekletmesin. */
const getir = (girdi: string, ayar?: RequestInit) =>
  fetch(girdi, { ...ayar, signal: AbortSignal.timeout(15_000) });

function tamamla<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(`Veritabanı: ${error.message}`);
  return data;
}

export async function izinKaydet(db: Db, hesapId: string, izin: Izin): Promise<void> {
  tamamla(await db.from("hesap_izinleri").upsert({
    hesap_id: hesapId, ...izin, guncellendi: new Date().toISOString(),
  }));
}

async function gecerliErisim(db: Db, hesap: HesapSatiri): Promise<string> {
  const izin = tamamla(await db.from("hesap_izinleri").select("*").eq("hesap_id", hesap.id).maybeSingle());
  if (!izin) throw new PlatformHatasi("izin_bitti", "Hesap izni yok.");
  const kalan = Date.parse(izin.erisim_bitis) - Date.now();

  if (hesap.platform === "tiktok") {
    if (kalan > 10 * DAKIKA) return izin.erisim;
    if (!izin.yenileme) throw new PlatformHatasi("izin_bitti", "Yenileme izni yok.");
    // Eski yenileme izni bu çağrıyla geçersiz olur: yenisi veri okunmadan önce yazılır.
    const yeni = await tiktokIzinYenile(izin.yenileme, tiktokAyari(), getir);
    await izinKaydet(db, hesap.id, yeni);
    return yeni.erisim;
  }

  if (kalan <= 0) throw new PlatformHatasi("izin_bitti", "İznin süresi doldu.");
  // Instagram izni 60 gün geçerli ve en az 24 saatlik olmalı; bitmesine 30 gün kala yenilenir.
  if (kalan < 30 * GUN) {
    try {
      const yeni = await instagramIzinYenile(izin.erisim, getir);
      await izinKaydet(db, hesap.id, yeni);
      return yeni.erisim;
    } catch (hata) {
      if (hata instanceof PlatformHatasi && hata.kod === "izin_bitti") throw hata;
      console.warn("Instagram izni yenilenemedi, eldeki izin hâlâ geçerli.", hata);
    }
  }
  return izin.erisim;
}

export function erisimleTopla(platform: "tiktok" | "instagram", erisim: string): Promise<Toplama> {
  return platform === "tiktok" ? tiktokTopla(erisim, getir) : instagramTopla(erisim, getir);
}

/** Hesabı ekler ya da var olanı günceller. Marka verilmezse eski markası korunur. */
export async function hesapYaz(db: Db, platform: Platform, ozet: HesapOzeti, markaId: string | null): Promise<string> {
  const satir = tamamla(await db.from("hesaplar")
    .upsert({ platform, ...ozet, ...(markaId ? { marka_id: markaId } : {}) }, { onConflict: "platform,harici_id" })
    .select("id").single());
  return satir!.id;
}

export async function toplamaKaydet(db: Db, hesap: HesapSatiri, toplama: Toplama): Promise<void> {
  const { harici_id: _, ...ozet } = toplama.hesap;
  tamamla(await db.from("hesaplar").update(ozet).eq("id", hesap.id));
  tamamla(await db.rpc("gonderileri_yaz", {
    p_hesap: hesap.id, p_satirlar: toplama.gonderiler, p_tam: toplama.tam,
  }));
  tamamla(await db.rpc("gunluk_kaydet", {
    p_hesap: hesap.id, p_toplam_gonderilerden: hesap.platform !== "youtube",
  }));
}

const MESAJLAR = {
  izin_bitti: "Hesap izni bitti. Yeniden bağla.",
  kota: "Platform günlük sınıra ulaştı. Sonraki güncellemede yeniden denenecek.",
  bulunamadi: "Hesap bulunamadı. Adı değişmiş ya da kapatılmış olabilir.",
  gecici: "Platform yanıt vermedi. Sonraki güncellemede yeniden denenecek.",
};

export async function hesabiGuncelle(db: Db, hesap: HesapSatiri): Promise<Sonuc> {
  if (!tamamla(await db.rpc("hesap_kilitle", { p_hesap: hesap.id }))) return "atlanan";
  try {
    const toplama = hesap.platform === "youtube"
      ? await youtubeTopla(hesap.harici_id, youtubeAnahtari(), getir)
      : await erisimleTopla(hesap.platform, await gecerliErisim(db, hesap));
    await toplamaKaydet(db, hesap, toplama);
    return "basarili";
  } catch (hata) {
    console.error(`Hesap güncellenemedi (${hesap.platform} ${hesap.id})`, hata);
    const kod = hata instanceof PlatformHatasi ? hata.kod : "gecici";
    // YouTube hesap izni kullanmaz: yetki hatası API anahtarının sorunudur, yeniden bağlamak çözmez.
    const anahtarSorunu = hesap.platform === "youtube" && kod === "izin_bitti";
    await db.from("hesaplar").update({
      durum: kod === "izin_bitti" && !anahtarSorunu ? "yeniden_bagla" : "hata",
      hata_mesaji: hata instanceof KullaniciHatasi ? hata.message
        : anahtarSorunu ? "YouTube anahtarı kabul edilmedi. Anahtarı kontrol et." : MESAJLAR[kod],
      kilit_bitis: null,
    }).eq("id", hesap.id);
    return "hatali";
  }
}
