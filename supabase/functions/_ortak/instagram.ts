import { PlatformHatasi, sayi } from "./turler.ts";
import type {
  Getir,
  Gonderi,
  GonderiTuru,
  HataKodu,
  HesapOzeti,
  Izin,
  Sayi,
  Toplama,
} from "./turler.ts";

export interface InstagramAyar {
  uygulamaKimligi: string;
  uygulamaSirri: string;
  /** Meta'daki giriş ayarının numarası: hangi izinlerin isteneceğini o belirler. */
  yapilandirmaKimligi: string;
  donusAdresi: string;
}

const SURUM = "v27.0";
const IZIN_ADRESI = "https://www.facebook.com/dialog/oauth";
const GRAPH_ADRESI = `https://graph.facebook.com/${SURUM}`;

export function instagramIzinAdresi(
  ayar: InstagramAyar,
  durumKodu: string,
): string {
  const adres = new URL(IZIN_ADRESI);
  adres.searchParams.set("client_id", ayar.uygulamaKimligi);
  adres.searchParams.set("config_id", ayar.yapilandirmaKimligi);
  adres.searchParams.set("redirect_uri", ayar.donusAdresi);
  adres.searchParams.set("response_type", "code");
  adres.searchParams.set("override_default_response_type", "true");
  adres.searchParams.set("state", durumKodu);
  adres.searchParams.set("prompt", "login");
  return adres.toString();
}

const KOTA_KODLARI = new Set([4, 17, 32, 613]);

function kodSayisi(deger: unknown): number | null {
  if (typeof deger === "number" && Number.isFinite(deger)) return deger;
  if (typeof deger === "string" && deger.trim() !== "") {
    const n = Number(deger);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function hataKodu(yanit: Response, govde: unknown): HataKodu {
  const veri =
    govde && typeof govde === "object"
      ? (govde as { error?: { code?: unknown }; code?: unknown })
      : null;
  const kod = kodSayisi(veri?.error?.code ?? veri?.code);
  if (kod === 190) return "izin_bitti";
  if (kod !== null && KOTA_KODLARI.has(kod)) return "kota";
  if (yanit.status === 401) return "izin_bitti";
  if (yanit.status === 429) return "kota";
  if (yanit.status === 404) return "bulunamadi";
  return "gecici";
}

function hataFirlat(yanit: Response, govde: unknown): never {
  const kod = hataKodu(yanit, govde);
  // Yalnızca numaralar yazılır: Meta'nın metni hesap bilgisi taşıyabilir.
  const hata = (
    govde as { error?: { code?: unknown; error_subcode?: unknown } } | null
  )?.error;
  const numaralar = [kodSayisi(hata?.code), kodSayisi(hata?.error_subcode)]
    .filter((numara) => numara !== null)
    .join("/");
  throw new PlatformHatasi(
    kod,
    `Instagram isteği başarısız (HTTP ${yanit.status}${numaralar && `, kod ${numaralar}`})`,
  );
}

function govdeHataVar(govde: unknown): boolean {
  if (!govde || typeof govde !== "object") return false;
  const hata = (govde as { error?: unknown }).error;
  if (hata === undefined || hata === null || hata === false) return false;
  if (typeof hata === "object" && Object.keys(hata as object).length === 0) {
    return false;
  }
  return true;
}

async function jsonOku(yanit: Response): Promise<unknown> {
  let metin: string;
  try {
    metin = await yanit.text();
  } catch {
    return null;
  }
  if (metin.trim() === "") return null;
  try {
    return JSON.parse(metin);
  } catch {
    return null;
  }
}

async function hamIstek(
  adres: string,
  getir: Getir,
  ayar?: RequestInit,
): Promise<{ yanit: Response; govde: unknown }> {
  let yanit: Response;
  try {
    yanit = await getir(adres, ayar);
  } catch {
    throw new PlatformHatasi("gecici", "Instagram ağına ulaşılamadı");
  }
  const govde = await jsonOku(yanit);
  return { yanit, govde };
}

async function istekJson(
  adres: string,
  getir: Getir,
  ayar?: RequestInit,
): Promise<unknown> {
  const { yanit, govde } = await hamIstek(adres, getir, ayar);
  if (!yanit.ok || govdeHataVar(govde)) hataFirlat(yanit, govde);
  return govde;
}

function metin(deger: unknown): string | null {
  return typeof deger === "string" && deger.length > 0 ? deger : null;
}

/** Kodu erişim iznine çevirir. Süre gelmezse izin süresizdir. */
export async function instagramKodDegistir(
  kod: string,
  ayar: InstagramAyar,
  getir: Getir,
  simdi: Date = new Date(),
): Promise<Izin> {
  const soru = new URLSearchParams({
    client_id: ayar.uygulamaKimligi,
    client_secret: ayar.uygulamaSirri,
    redirect_uri: ayar.donusAdresi,
    code: kod,
  });
  const govde = (await istekJson(
    `${GRAPH_ADRESI}/oauth/access_token?${soru}`,
    getir,
  )) as { access_token?: unknown; expires_in?: unknown } | null;
  const erisim = metin(govde?.access_token);
  if (erisim === null) {
    throw new PlatformHatasi("gecici", "Instagram erişim anahtarı alınamadı");
  }
  const saniye = kodSayisi(govde?.expires_in);
  return {
    erisim,
    erisim_bitis:
      saniye !== null && saniye > 0
        ? new Date(simdi.getTime() + saniye * 1000).toISOString()
        : null,
    yenileme: null,
    yenileme_bitis: null,
  };
}

/** Panele izin verilen bütün Instagram hesaplarının kimlikleri. */
export async function instagramHesaplari(
  erisim: string,
  getir: Getir,
): Promise<string[]> {
  const govde = (await istekJson(
    `${GRAPH_ADRESI}/me/assigned_instagram_accounts?fields=id,username&limit=100` +
      `&access_token=${encodeURIComponent(erisim)}`,
    getir,
  )) as { data?: unknown } | null;
  const hesaplar = Array.isArray(govde?.data) ? govde.data : [];
  const kimlikler = hesaplar
    .map((hesap) => metin((hesap as { id?: unknown } | null)?.id))
    .filter((kimlik) => kimlik !== null);
  if (kimlikler.length === 0) {
    throw new PlatformHatasi("bulunamadi", "İzin verilen Instagram hesabı yok");
  }
  return kimlikler;
}

const HESAP_ALANLARI =
  "id,username,name,profile_picture_url,followers_count,media_count";
const MEDYA_ALANLARI = [
  "id",
  "caption",
  "media_type",
  "media_product_type",
  "permalink",
  "thumbnail_url",
  "media_url",
  "timestamp",
  "like_count",
  "comments_count",
];
const MEDYA_ALANLARI_TAM = MEDYA_ALANLARI.join(",");
const MEDYA_ALANLARI_KISA = MEDYA_ALANLARI.filter(
  (alan) => alan !== "caption" && alan !== "media_product_type",
).join(",");

interface MedyaHam {
  id?: unknown;
  caption?: unknown;
  media_type?: unknown;
  media_product_type?: unknown;
  permalink?: unknown;
  thumbnail_url?: unknown;
  media_url?: unknown;
  timestamp?: unknown;
  like_count?: unknown;
  comments_count?: unknown;
}

function hesapCevir(govde: unknown): HesapOzeti {
  const veri = (govde ?? {}) as Record<string, unknown>;
  const hariciId = metin(veri.id);
  if (hariciId === null) {
    throw new PlatformHatasi("gecici", "Instagram hesap bilgisi alınamadı");
  }
  const kullaniciAdi = metin(veri.username);
  return {
    harici_id: hariciId,
    kullanici_adi: kullaniciAdi,
    gorunen_ad: metin(veri.name),
    profil_url:
      kullaniciAdi !== null
        ? `https://www.instagram.com/${kullaniciAdi}/`
        : null,
    avatar_url: metin(veri.profile_picture_url),
    takipci: sayi(veri.followers_count),
    toplam_izlenme: null,
    toplam_begeni: null,
    gonderi_sayisi: sayi(veri.media_count),
  };
}

function turBul(mediaType: unknown): GonderiTuru {
  if (mediaType === "CAROUSEL_ALBUM") return "album";
  if (mediaType === "IMAGE") return "gorsel";
  if (mediaType === "VIDEO") return "reel";
  return "gorsel";
}

function gonderiCevir(ham: MedyaHam): Gonderi {
  const kimlikHam = ham.id;
  const hariciId =
    typeof kimlikHam === "string" || typeof kimlikHam === "number"
      ? String(kimlikHam)
      : "";
  const thumbnail = metin(ham.thumbnail_url);
  const mediaUrl = metin(ham.media_url);
  const kapak =
    thumbnail ?? (ham.media_type === "IMAGE" ? mediaUrl : null);
  return {
    harici_id: hariciId,
    tur: turBul(ham.media_type),
    baslik: typeof ham.caption === "string" ? ham.caption : "",
    url: metin(ham.permalink),
    kapak_url: kapak,
    yayin_tarihi: metin(ham.timestamp),
    izlenme: null,
    begeni: sayi(ham.like_count),
    yorum: sayi(ham.comments_count),
    paylasim: null,
    kaydetme: null,
  };
}

function medyaAdresi(
  kullaniciId: string,
  alanlar: string,
  sonraki: string | null,
  erisim: string,
): string {
  const devam =
    sonraki !== null ? `&after=${encodeURIComponent(sonraki)}` : "";
  return (
    `${GRAPH_ADRESI}/${encodeURIComponent(kullaniciId)}/media` +
    `?fields=${alanlar}&limit=50${devam}` +
    `&access_token=${encodeURIComponent(erisim)}`
  );
}

interface InsightsSayilari {
  izlenme: Sayi;
  kaydetme: Sayi;
  paylasim: Sayi;
}

function insightsSayilari(govde: unknown): InsightsSayilari {
  const sonuc: InsightsSayilari = {
    izlenme: null,
    kaydetme: null,
    paylasim: null,
  };
  if (!govde || typeof govde !== "object") return sonuc;
  const veri = (govde as { data?: unknown }).data;
  if (!Array.isArray(veri)) return sonuc;
  for (const og of veri) {
    if (!og || typeof og !== "object") continue;
    const kayit = og as { name?: unknown; values?: unknown };
    const degerler = Array.isArray(kayit.values) ? kayit.values : [];
    const ilk = degerler[0];
    const ilkKayit =
      ilk && typeof ilk === "object" ? (ilk as { value?: unknown }) : null;
    const deger = sayi(ilkKayit?.value);
    if (kayit.name === "views") sonuc.izlenme = deger;
    else if (kayit.name === "saved") sonuc.kaydetme = deger;
    else if (kayit.name === "shares") sonuc.paylasim = deger;
  }
  return sonuc;
}

function insightsAdresi(medyaId: string, erisim: string): string {
  return (
    `${GRAPH_ADRESI}/${encodeURIComponent(medyaId)}/insights` +
    `?metric=views,saved,shares` +
    `&access_token=${encodeURIComponent(erisim)}`
  );
}

async function insightsDoldur(
  gonderiler: Gonderi[],
  erisim: string,
  getir: Getir,
): Promise<void> {
  let sira = 0;
  const durum: { hata: PlatformHatasi | null } = { hata: null };

  async function isci(): Promise<void> {
    while (true) {
      if (durum.hata !== null) return;
      const i = sira;
      sira++;
      if (i >= gonderiler.length) return;
      const gonderi = gonderiler[i];
      try {
        const govde = await istekJson(
          insightsAdresi(gonderi.harici_id, erisim),
          getir,
        );
        const sayilar = insightsSayilari(govde);
        gonderi.izlenme = sayilar.izlenme;
        gonderi.kaydetme = sayilar.kaydetme;
        gonderi.paylasim = sayilar.paylasim;
        if (sayilar.izlenme === null) {
          console.warn(`Instagram ${gonderi.harici_id}: izlenme boş döndü`);
        }
      } catch (hata) {
        if (
          hata instanceof PlatformHatasi &&
          (hata.kod === "izin_bitti" || hata.kod === "kota")
        ) {
          durum.hata = hata;
          return;
        }
        console.warn(
          `Instagram ${gonderi.harici_id}: istatistik okunamadı.`,
          hata instanceof Error ? hata.message : "",
        );
      }
    }
  }

  const isciSayisi = Math.min(5, gonderiler.length);
  const isciler: Promise<void>[] = [];
  for (let i = 0; i < isciSayisi; i++) {
    isciler.push(isci());
  }
  await Promise.all(isciler);
  if (durum.hata !== null) throw durum.hata;
}

export async function instagramTopla(
  erisim: string,
  hariciId: string,
  getir: Getir,
): Promise<Toplama> {
  const { yanit, govde: hesapGovde } = await hamIstek(
    `${GRAPH_ADRESI}/${encodeURIComponent(hariciId)}?fields=${HESAP_ALANLARI}` +
      `&access_token=${encodeURIComponent(erisim)}`,
    getir,
  );
  if (!yanit.ok || govdeHataVar(hesapGovde)) {
    // 100/33: izin duruyor ama hesabı artık görmüyor (hesap Meta'da başka portföye geçmiş).
    // Kendiliğinden düzelmez, yeniden bağlamak gerekir.
    const hata = (
      hesapGovde as { error?: { code?: unknown; error_subcode?: unknown } } | null
    )?.error;
    if (kodSayisi(hata?.code) === 100 && kodSayisi(hata?.error_subcode) === 33) {
      throw new PlatformHatasi("izin_bitti", "Instagram izni hesabı görmüyor (kod 100/33)");
    }
    hataFirlat(yanit, hesapGovde);
  }
  const hesap = hesapCevir(hesapGovde);

  let alanlar = MEDYA_ALANLARI_TAM;
  let sayfaSayisi = 0;
  let sonraki: string | null = null;
  let tam = true;
  const hamGonderiler: MedyaHam[] = [];

  while (sayfaSayisi < 2) {
    let sonuc = await hamIstek(
      medyaAdresi(hesap.harici_id, alanlar, sonraki, erisim),
      getir,
    );
    if (sonuc.yanit.status === 400 && alanlar === MEDYA_ALANLARI_TAM) {
      const kod = hataKodu(sonuc.yanit, sonuc.govde);
      if (kod !== "izin_bitti" && kod !== "kota") {
        alanlar = MEDYA_ALANLARI_KISA;
        sonuc = await hamIstek(
          medyaAdresi(hesap.harici_id, alanlar, sonraki, erisim),
          getir,
        );
      }
    }
    if (!sonuc.yanit.ok || govdeHataVar(sonuc.govde)) {
      hataFirlat(sonuc.yanit, sonuc.govde);
    }
    const govde =
      sonuc.govde && typeof sonuc.govde === "object"
        ? (sonuc.govde as {
            data?: unknown;
            paging?: {
              next?: unknown;
              cursors?: { after?: unknown };
            };
          })
        : null;
    const medyalar = Array.isArray(govde?.data) ? govde.data : [];
    for (const medya of medyalar) {
      if (medya && typeof medya === "object") {
        hamGonderiler.push(medya as MedyaHam);
      }
    }
    sayfaSayisi++;
    const next = govde?.paging?.next;
    if (typeof next !== "string" || next === "") {
      tam = true;
      break;
    }
    if (sayfaSayisi >= 2) {
      tam = false;
      break;
    }
    const after = govde?.paging?.cursors?.after;
    if (typeof after !== "string" || after === "") {
      tam = false;
      break;
    }
    sonraki = after;
  }

  const gonderiler = hamGonderiler.map(gonderiCevir);
  await insightsDoldur(gonderiler, erisim, getir);
  return { hesap, gonderiler, tam };
}
