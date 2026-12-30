// Platformlarda haftanın en çok izlenenleri. YouTube kendi API'sinden, TikTok Türkiye Endless'in anahtarsız açık
// API'sinden, dünya TikTok ve Instagram listeleri Buzzlytics'in haftalık sayfasından gelir.
import { PlatformHatasi, sayi, type Getir, type Sayi } from "./turler.ts";
import { apiIste, gonderiYap } from "./youtube.ts";

export type Bolge = "tr" | "dunya";
export type ListeAdi = "kisa" | "video" | "tiktok" | "instagram";

export interface TrendSatiri {
  baslik: string;
  kanal: string;
  url: string;
  kapak_url: string | null;
  izlenme: Sayi;
  /** ISO 8601; kaynak söylemiyorsa null */
  yayin_tarihi: string | null;
}
export interface TrendListesi { bolge: Bolge; liste: ListeAdi; satirlar: TrendSatiri[] }

const ADET = 10;
const HAFTA = 7 * 86_400_000;
const AZAMI_SAYFA = 4; // arama günde 100 çağrıyla sınırlı
const BASLIK_SINIRI = 200;
const REKLAM_ORANI = 0.001; // parayla gösterilen videoda beğeni izlenmenin binde birini bulmuyor
const ENDLESS = "https://api.endless.app/social/tiktok-trends/public/turkey";
const BUZZLYTICS = "https://www.buzzlytics.io/data/most-viewed/";

/** Beğeni sayısı gizliyse reklam denmez. */
const reklamGibi = (izlenme: Sayi, begeni: Sayi) =>
  izlenme !== null && begeni !== null && begeni < izlenme * REKLAM_ORANI;

const siralaKes = (satirlar: TrendSatiri[]) =>
  satirlar.sort((a, b) => (b.izlenme ?? 0) - (a.izlenme ?? 0)).slice(0, ADET);

const metin = (deger: unknown) => (typeof deger === "string" ? deger.trim().slice(0, BASLIK_SINIRI) : "");

/** Adres beklenen siteye gitmiyorsa null: başka siteden gelen liste panele yabancı bağlantı sokamasın. */
function siteAdresi(deger: unknown, site: string): string | null {
  try {
    const url = new URL(String(deger));
    return url.protocol === "https:" && (url.hostname === site || url.hostname === `www.${site}`) ? url.href : null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------ YouTube
/** Dili söylenmişse ona, söylenmemişse başlığın harflerine bakılır (ə Azerbaycancadır). Türkiye'deki kanal hep sayılır. */
function turkceMi(snippet: any, ulke: string | undefined): boolean {
  if (ulke === "TR") return true;
  const dil = snippet.defaultAudioLanguage ?? snippet.defaultLanguage;
  if (typeof dil === "string") return dil.toLowerCase().startsWith("tr");
  const baslik = String(snippet.title ?? "");
  return /[ğışĞİŞ]/.test(baslik) && !/[əƏ]/.test(baslik);
}

async function kanalUlkeleri(videolar: any[], anahtar: string, getir: Getir): Promise<Map<string, string>> {
  const kimlikler = [...new Set(videolar.map((v) => v.snippet?.channelId).filter((id) => typeof id === "string"))];
  if (!kimlikler.length) return new Map();
  const veri = await apiIste("channels", { part: "snippet", id: kimlikler.join(",") }, anahtar, getir);
  return new Map((veri?.items ?? []).map((k: any) => [k.id, k.snippet?.country]));
}

async function aramaListesi(
  bolge: Bolge, tur: "kisa" | "video", sure: string, anahtar: string, getir: Getir, simdi: number,
): Promise<TrendSatiri[]> {
  const satirlar: TrendSatiri[] = [];
  let sayfa: string | undefined;
  for (let i = 0; i < AZAMI_SAYFA && satirlar.length < ADET; i++) {
    const arama = await apiIste("search", {
      part: "id", type: "video", order: "viewCount", maxResults: "50", videoDuration: sure,
      publishedAfter: new Date(simdi - HAFTA).toISOString().replace(/\.\d+Z$/, "Z"),
      ...(bolge === "tr" ? { regionCode: "TR", relevanceLanguage: "tr" } : {}),
      ...(sayfa ? { pageToken: sayfa } : {}),
    }, anahtar, getir);
    const kimlikler = (arama?.items ?? []).map((o: any) => o?.id?.videoId).filter((id: unknown) => typeof id === "string");
    if (!kimlikler.length) break;
    const veri = await apiIste("videos", { part: "snippet,statistics,contentDetails", id: kimlikler.join(",") }, anahtar, getir);
    const videolar = (veri?.items ?? []).filter((v: any) => (v.snippet?.liveBroadcastContent ?? "none") === "none");
    const ulkeler = bolge === "tr" ? await kanalUlkeleri(videolar, anahtar, getir) : null;
    for (const v of videolar) {
      const g = gonderiYap(v);
      if (g.tur !== tur || reklamGibi(g.izlenme, g.begeni) || (ulkeler && !turkceMi(v.snippet ?? {}, ulkeler.get(v.snippet?.channelId)))) continue;
      satirlar.push({
        baslik: metin(g.baslik), kanal: metin(v.snippet?.channelTitle),
        url: tur === "kisa" ? `https://www.youtube.com/shorts/${g.harici_id}` : g.url!,
        kapak_url: g.kapak_url, izlenme: g.izlenme, yayin_tarihi: g.yayin_tarihi,
      });
    }
    sayfa = arama?.nextPageToken;
    if (!sayfa) break;
  }
  return satirlar;
}

/** Son 7 günde yayınlanıp en çok izlenenler. YouTube uzun videoyu iki ayrı süre süzgecine böler. */
export async function youtubeTrend(
  bolge: Bolge, tur: "kisa" | "video", anahtar: string, getir: Getir, simdi: number,
): Promise<TrendSatiri[]> {
  const sureler = tur === "kisa" ? ["short"] : ["medium", "long"];
  const parcalar = await Promise.all(sureler.map((s) => aramaListesi(bolge, tur, s, anahtar, getir, simdi)));
  return siralaKes(parcalar.flat());
}

// ------------------------------------------------------------ açık listeler
async function sayfaAl(adres: string, getir: Getir): Promise<Response> {
  let yanit: Response;
  try {
    yanit = await getir(adres);
  } catch {
    throw new PlatformHatasi("gecici", "Liste sayfasına ulaşılamadı");
  }
  if (!yanit.ok) throw new PlatformHatasi("gecici", `Liste sayfası yanıt vermedi (HTTP ${yanit.status})`);
  return yanit;
}

const bicimBozuk = () => new PlatformHatasi("gecici", "Liste sayfasının biçimi değişmiş");

/** Öne çıkanlar akışından son 7 günde yayınlananlar; reklama benzeyenler alınmaz. */
export async function tiktokTurkiye(getir: Getir, simdi: number): Promise<TrendSatiri[]> {
  const veri = await (await sayfaAl(ENDLESS, getir)).json().catch(() => null);
  if (!Array.isArray(veri?.videos)) throw bicimBozuk();
  const uzunSureli = Array.isArray(veri.longest) ? veri.longest.map((o: any) => o?.video) : [];
  const satirlar = new Map<string, TrendSatiri>();
  for (const v of [...veri.videos, ...uzunSureli]) {
    const url = siteAdresi(v?.url, "tiktok.com");
    const izlenme = sayi(v?.play_count);
    const yas = simdi - Date.parse(v?.created_at);
    if (!url || !izlenme || !(yas <= HAFTA) || reklamGibi(izlenme, sayi(v.like_count))) continue;
    satirlar.set(url, {
      baslik: metin(v.text), kanal: v.author?.username ? `@${metin(v.author.username)}` : "", url,
      kapak_url: typeof v.cover_url === "string" ? v.cover_url : null, izlenme, yayin_tarihi: new Date(v.created_at).toISOString(),
    });
  }
  return siralaKes([...satirlar.values()]);
}

const CARPAN: Record<string, number> = { "": 1, K: 1e3, M: 1e6, B: 1e9 };

/** TikTok video numarasının üst 32 biti yayın anıdır. */
function tiktokTarihi(url: string): string | null {
  const id = url.match(/\/video\/(\d{15,20})/)?.[1];
  return id ? new Date(Number(BigInt(id) >> 32n) * 1000).toISOString() : null;
}

/** Sayfa listeyi arama motorları için ayrıca düzenli veri olarak verir; satır "@hesap: başlık (1.2M views)" biçimindedir. */
export async function buzzlyticsListesi(platform: "tiktok" | "instagram", getir: Getir): Promise<TrendSatiri[]> {
  const html = await (await sayfaAl(BUZZLYTICS + platform, getir)).text();
  let ogeler: any[] = [];
  for (const [, parca] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const veri = JSON.parse(parca);
      if (veri?.["@type"] === "ItemList" && Array.isArray(veri.itemListElement)) ogeler = veri.itemListElement;
    } catch { /* başka bir betik parçası */ }
  }
  const satirlar = ogeler.flatMap((o): TrendSatiri[] => {
    const url = siteAdresi(o?.url, `${platform}.com`);
    const ad = String(o?.name ?? "").match(/^(@[^:\s]+): ([\s\S]*) \(([\d.]+)([KMB]?) views\)$/);
    if (!url || !ad) return [];
    return [{
      baslik: /^(post|original sound - .*)$/.test(ad[2]) ? "" : metin(ad[2]), kanal: ad[1], url, kapak_url: null,
      izlenme: Math.round(Number(ad[3]) * CARPAN[ad[4]]), yayin_tarihi: platform === "tiktok" ? tiktokTarihi(url) : null,
    }];
  });
  if (!satirlar.length) throw bicimBozuk();
  return siralaKes(satirlar);
}

/** Bütün listeleri birlikte okur. Bozulan kaynak öbürlerini durdurmaz; boş gelen liste de hata sayılır, eskisi silinmesin. */
export async function trendleriTopla(anahtar: string, getir: Getir, simdi = Date.now()): Promise<{
  listeler: TrendListesi[]; hatalar: { bolge: Bolge; liste: ListeAdi; mesaj: string }[];
}> {
  const isler: { bolge: Bolge; liste: ListeAdi; is: () => Promise<TrendSatiri[]> }[] = [
    ...(["tr", "dunya"] as const).flatMap((bolge) => (["kisa", "video"] as const).map((liste) =>
      ({ bolge, liste, is: () => youtubeTrend(bolge, liste, anahtar, getir, simdi) }))),
    { bolge: "tr", liste: "tiktok", is: () => tiktokTurkiye(getir, simdi) },
    { bolge: "dunya", liste: "tiktok", is: () => buzzlyticsListesi("tiktok", getir) },
    { bolge: "dunya", liste: "instagram", is: () => buzzlyticsListesi("instagram", getir) },
  ];
  const sonuc = { listeler: [] as TrendListesi[], hatalar: [] as { bolge: Bolge; liste: ListeAdi; mesaj: string }[] };
  await Promise.all(isler.map(async ({ bolge, liste, is }) => {
    try {
      const satirlar = await is();
      if (!satirlar.length) throw new PlatformHatasi("gecici", "Liste boş geldi");
      sonuc.listeler.push({ bolge, liste, satirlar });
    } catch (hata) {
      sonuc.hatalar.push({ bolge, liste, mesaj: hata instanceof PlatformHatasi ? hata.message : "Beklenmeyen hata" });
    }
  }));
  return sonuc;
}
