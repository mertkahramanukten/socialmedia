// Hesap bağlama.
//   POST { islem: "youtube", girdi, marka_id }   → kanalı ekler
//   POST { islem: "izin", platform, marka_id }   → { adres }: platformun izin sayfası
//   GET  ?code&state | ?error&state              → platformdan dönüş; panele yönlendirir
import { erisimleTopla, hesabiGuncelle, hesapYaz, izinKaydet, toplamaKaydet } from "../_ortak/guncelle.ts";
import { instagramIzinAdresi, instagramKodDegistir } from "../_ortak/instagram.ts";
import {
  type Db, hataYaniti, instagramAyari, KullaniciHatasi, onIstek, PANEL_ADRESI,
  sahipKimligi, tiktokAyari, yanit, yoneticiDb, youtubeAnahtari,
} from "../_ortak/sunucu.ts";
import { tiktokIzinAdresi, tiktokKodDegistir } from "../_ortak/tiktok.ts";
import { PlatformHatasi } from "../_ortak/turler.ts";
import { youtubeKanalBul } from "../_ortak/youtube.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const panele = (sonuc: "tamam" | "iptal" | "sure" | "hata") =>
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
    const platform = istek.platform as "tiktok" | "instagram";
    const izin = platform === "tiktok"
      ? await tiktokKodDegistir(kod, tiktokAyari(), fetch)
      : await instagramKodDegistir(kod, instagramAyari(), fetch);
    const toplama = await erisimleTopla(platform, izin.erisim);
    const id = await hesapYaz(db, platform, toplama.hesap, istek.marka_id);
    await izinKaydet(db, id, izin);
    await toplamaKaydet(db, { id, platform, harici_id: toplama.hesap.harici_id }, toplama);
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
