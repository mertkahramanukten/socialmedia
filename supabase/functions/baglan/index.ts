// Hesap bağlama.
//   POST { islem: "youtube", girdi, marka_id }   → kanalı ekler
//   POST { islem: "izin", platform, marka_id }   → { adres }: platformun izin sayfası
//   GET  ?code&state | ?error&state              → platformdan dönüş; panele yönlendirir
import { erisimleTopla, hesabiGuncelle, hesapYaz, izinKaydet, toplamaKaydet } from "../_ortak/guncelle.ts";
import { instagramHesaplari, instagramIzinAdresi, instagramKodDegistir } from "../_ortak/instagram.ts";
import {
  type Db, hataYaniti, instagramAyari, KullaniciHatasi, onIstek, PANEL_ADRESI,
  sahipKimligi, tiktokAyari, yanit, yoneticiDb, youtubeAnahtari,
} from "../_ortak/sunucu.ts";
import { tiktokIzinAdresi, tiktokKodDegistir } from "../_ortak/tiktok.ts";
import { type Izin, PlatformHatasi } from "../_ortak/turler.ts";
import { youtubeKanalBul } from "../_ortak/youtube.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const panele = (sonuc: "tamam" | "eksik" | "iptal" | "sure" | "hata") =>
  new Response(null, { status: 303, headers: { Location: `${PANEL_ADRESI}/?baglanti=${sonuc}#hesaplar` } });

async function youtubeEkle(db: Db, girdi: unknown, markaId: string | null): Promise<Response> {
  if (typeof girdi !== "string" || !girdi.trim() || girdi.length > 200) {
    throw new KullaniciHatasi("Kanal adını ya da adresini yaz.");
  }
  let ozet;
  try {
    ozet = await youtubeKanalBul(girdi.trim(), youtubeAnahtari(), fetch);
  } catch (hata) {
    if (hata instanceof PlatformHatasi && hata.kod === "bulunamadi") {
      throw new KullaniciHatasi("Bu adla bir YouTube kanalı bulunamadı.", 404);
    }
    throw hata;
  }
  const id = await hesapYaz(db, "youtube", ozet, markaId);
  await hesabiGuncelle(db, { id, platform: "youtube", harici_id: ozet.harici_id });
  return yanit({ tamam: true });
}

async function izinBaslat(db: Db, platform: unknown, markaId: string | null, kullaniciId: string): Promise<Response> {
  if (platform !== "tiktok" && platform !== "instagram") throw new KullaniciHatasi("Bilinmeyen platform.");
  const kod = crypto.randomUUID() + crypto.randomUUID();
  const adres = platform === "tiktok"
    ? tiktokIzinAdresi(tiktokAyari(), kod)
    : instagramIzinAdresi(instagramAyari(), kod);
  await db.from("izin_istekleri").delete().lt("bitis", new Date().toISOString());
  const { error } = await db.from("izin_istekleri")
    .insert({ durum_kodu: kod, platform, marka_id: markaId, kullanici_id: kullaniciId });
  if (error) throw error;
  return yanit({ adres });
}

async function izinliHesapEkle(
  db: Db, platform: "tiktok" | "instagram", izin: Izin, hariciId: string, markaId: string | null,
): Promise<void> {
  const toplama = await erisimleTopla(platform, izin.erisim, hariciId);
  const id = await hesapYaz(db, platform, toplama.hesap, markaId);
  await izinKaydet(db, id, izin);
  await toplamaKaydet(db, { id, platform, harici_id: toplama.hesap.harici_id }, toplama);
}

/** Tek girişte izin verilen bütün hesapları ekler; biri okunamazsa ötekiler yine eklenir. */
async function instagramEkle(db: Db, kod: string, markaId: string | null): Promise<Response> {
  const izin = await instagramKodDegistir(kod, instagramAyari(), fetch);
  const kimlikler = await instagramHesaplari(izin.erisim, fetch);
  // Meta daha önce bağlanan hesapları da döndürür: onların markası değişmez.
  const { data: eskiler, error } = await db.from("hesaplar")
    .select("harici_id").eq("platform", "instagram").in("harici_id", kimlikler);
  if (error) throw error;
  const kayitli = new Set(eskiler.map((satir) => satir.harici_id));
  let eklenen = 0;
  for (const kimlik of kimlikler) {
    try {
      await izinliHesapEkle(db, "instagram", izin, kimlik, kayitli.has(kimlik) ? null : markaId);
      eklenen++;
    } catch (hata) {
      console.error(`Instagram hesabı eklenemedi (${kimlik})`, hata);
    }
  }
  return panele(eklenen === kimlikler.length ? "tamam" : eklenen > 0 ? "eksik" : "hata");
}

async function donus(db: Db, soru: URLSearchParams): Promise<Response> {
  const durumKodu = soru.get("state");
  if (!durumKodu) return panele("hata");
  // Okurken silinir: aynı kod ikinci kez kullanılamaz.
  const { data: istek } = await db.from("izin_istekleri")
    .delete().eq("durum_kodu", durumKodu).select("platform, marka_id, bitis").maybeSingle();
  if (!istek || Date.parse(istek.bitis) < Date.now()) return panele("sure");
  const kod = soru.get("code");
  if (!kod) return panele("iptal");
  try {
    if (istek.platform === "instagram") return await instagramEkle(db, kod, istek.marka_id);
    const izin = await tiktokKodDegistir(kod, tiktokAyari(), fetch);
    await izinliHesapEkle(db, "tiktok", izin, "", istek.marka_id);
    return panele("tamam");
  } catch (hata) {
    console.error("Hesap bağlanamadı", hata);
    return panele("hata");
  }
}

Deno.serve(async (istek) => {
  if (istek.method === "OPTIONS") return onIstek();
  try {
    const db = yoneticiDb();
    if (istek.method === "GET") return await donus(db, new URL(istek.url).searchParams);
    if (istek.method !== "POST") return yanit({ hata: "Desteklenmeyen istek." }, 405);

    const kullaniciId = await sahipKimligi(istek, db);
    if (!kullaniciId) return yanit({ hata: "Önce giriş yap." }, 401);
    const govde = await istek.json().catch(() => ({}));
    const markaId = typeof govde.marka_id === "string" && UUID.test(govde.marka_id) ? govde.marka_id : null;
    if (govde.islem === "youtube") return await youtubeEkle(db, govde.girdi, markaId);
    if (govde.islem === "izin") return await izinBaslat(db, govde.platform, markaId, kullaniciId);
    throw new KullaniciHatasi("Bilinmeyen işlem.");
  } catch (hata) {
    return hataYaniti(hata);
  }
});
