import { PlatformHatasi, sayi } from "./turler.ts";
import type {
  Getir,
  Gonderi,
  GonderiTuru,
  HataKodu,
  HesapOzeti,
  Toplama,
} from "./turler.ts";

const TABAN = "https://www.googleapis.com/youtube/v3/";
const AZAMI_SAYFA = 10;
const GRUP_BOYU = 50;

interface KanalGirdisi {
  alan: "id" | "forHandle";
  deger: string;
}

function kanalGirdisi(girdi: string): KanalGirdisi {
  let metin = girdi.trim();
  metin = metin.replace(/^https?:\/\//i, "");
  metin = metin.replace(/^(www\.|m\.)/i, "");
  const alanAdi = metin.match(/^youtube\.com\/(.*)$/i);
  if (alanAdi) metin = alanAdi[1];
  metin = metin.replace(/[?#].*$/, "").replace(/\/+$/, "");
  try {
    metin = decodeURIComponent(metin); // tarayıcıdan kopyalanan Türkçe karakterli adres
  } catch { /* yüzde işareti geçen düz ad */ }
  const kanalYolu = metin.match(/^channel\/(UC[^/]+)/i);
  if (kanalYolu) return { alan: "id", deger: kanalYolu[1] };
  const adYolu = metin.match(/^@([^/]+)/); // "@ad/videos" gibi sekme adresleri de
  if (adYolu) return { alan: "forHandle", deger: "@" + adYolu[1] };
  if (metin.includes("/")) metin = metin.slice(metin.lastIndexOf("/") + 1);
  if (/^UC[\w-]+$/.test(metin)) return { alan: "id", deger: metin };
  return { alan: "forHandle", deger: "@" + metin };
}

function hataKoduBul(durum: number, govde: any): HataKodu {
  if (durum === 404) return "bulunamadi";
  if (durum === 429) return "kota";
  if (durum === 401) return "izin_bitti";
  if (durum === 403) {
    const nedenler: string[] = [];
    const hata = govde && typeof govde === "object" ? govde.error : null;
    if (hata && typeof hata === "object") {
      if (typeof hata.status === "string") nedenler.push(hata.status);
      if (Array.isArray(hata.errors)) {
        for (const e of hata.errors) {
          if (e && typeof e.reason === "string") nedenler.push(e.reason);
        }
      }
    }
    const birlesik = nedenler.join(" ").toLowerCase();
    if (
      birlesik.includes("quotaexceeded") ||
      birlesik.includes("ratelimitexceeded") ||
      birlesik.includes("resource_exhausted")
    ) {
      return "kota";
    }
    return "izin_bitti";
  }
  return "gecici";
}

function hataMesaji(kod: HataKodu, durum: number): string {
  if (kod === "bulunamadi") return "YouTube kaynağı bulunamadı";
  if (kod === "kota") return "YouTube kotası doldu";
  if (kod === "izin_bitti") return "YouTube izni geçersiz";
  return "YouTube isteği başarısız (HTTP " + durum + ")";
}

export async function apiIste(
  yol: string,
  parametreler: Record<string, string>,
  anahtar: string,
  getir: Getir,
): Promise<any> {
  const sorgu = new URLSearchParams();
  for (const [ad, deger] of Object.entries(parametreler)) {
    sorgu.set(ad, deger);
  }
  sorgu.set("key", anahtar);
  const adres = TABAN + yol + "?" + sorgu.toString();
  let yanit: Response;
  try {
    yanit = await getir(adres);
  } catch {
    throw new PlatformHatasi("gecici", "YouTube servisine ulaşılamadı");
  }
  if (!yanit.ok) {
    let govde: any = null;
    try {
      govde = await yanit.json();
    } catch {
      govde = null;
    }
    const kod = hataKoduBul(yanit.status, govde);
    throw new PlatformHatasi(kod, hataMesaji(kod, yanit.status));
  }
  try {
    return await yanit.json();
  } catch {
    throw new PlatformHatasi("gecici", "YouTube yanıtı okunamadı");
  }
}

function kanalOzeti(kanal: any): HesapOzeti {
  const snippet = kanal?.snippet ?? {};
  const statistics = kanal?.statistics ?? {};
  const thumbs = snippet.thumbnails ?? {};
  const avatar =
    thumbs.high?.url ?? thumbs.medium?.url ?? thumbs.default?.url ?? null;
  const gizli = statistics.hiddenSubscriberCount === true;
  const kimlik = typeof kanal?.id === "string" ? kanal.id : "";
  return {
    harici_id: kimlik,
    kullanici_adi:
      typeof snippet.customUrl === "string" && snippet.customUrl !== ""
        ? snippet.customUrl
        : null,
    gorunen_ad: typeof snippet.title === "string" ? snippet.title : null,
    profil_url: kimlik !== "" ? "https://www.youtube.com/channel/" + kimlik : null,
    avatar_url: typeof avatar === "string" ? avatar : null,
    takipci: gizli ? null : sayi(statistics.subscriberCount),
    toplam_izlenme: sayi(statistics.viewCount),
    toplam_begeni: null,
    gonderi_sayisi: sayi(statistics.videoCount),
  };
}

export async function youtubeKanalBul(
  girdi: string,
  anahtar: string,
  getir: Getir,
): Promise<HesapOzeti> {
  const { alan, deger } = kanalGirdisi(girdi);
  const veri = await apiIste(
    "channels",
    { part: "snippet,statistics,contentDetails", [alan]: deger },
    anahtar,
    getir,
  );
  const kanal = Array.isArray(veri?.items) ? veri.items[0] : null;
  if (!kanal) {
    throw new PlatformHatasi("bulunamadi", "YouTube kanalı bulunamadı");
  }
  return kanalOzeti(kanal);
}

function sureSaniye(iso: unknown): number | null {
  if (typeof iso !== "string") return null;
  const m = iso.match(
    /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/,
  );
  if (!m) return null;
  const gun = Number(m[1] ?? 0);
  const saat = Number(m[2] ?? 0);
  const dakika = Number(m[3] ?? 0);
  const saniye = Number(m[4] ?? 0);
  return gun * 86400 + saat * 3600 + dakika * 60 + saniye;
}

export function gonderiYap(video: any): Gonderi {
  const snippet = video?.snippet ?? {};
  const statistics = video?.statistics ?? {};
  const content = video?.contentDetails ?? {};
  const thumbs = snippet.thumbnails ?? {};
  const id = typeof video?.id === "string" ? video.id : "";
  const sure = sureSaniye(content.duration);
  const tur: GonderiTuru = sure !== null && sure > 0 && sure <= 180 ? "kisa" : "video";
  const kapak = thumbs.medium?.url ?? thumbs.default?.url ?? null;
  return {
    harici_id: id,
    tur,
    baslik: typeof snippet.title === "string" ? snippet.title : "",
    url: "https://www.youtube.com/watch?v=" + id,
    kapak_url: typeof kapak === "string" ? kapak : null,
    yayin_tarihi:
      typeof snippet.publishedAt === "string" ? snippet.publishedAt : null,
    izlenme: sayi(statistics.viewCount),
    begeni: sayi(statistics.likeCount),
    yorum: sayi(statistics.commentCount),
    paylasim: null,
    kaydetme: null,
  };
}

export async function youtubeTopla(
  kanalId: string,
  anahtar: string,
  getir: Getir,
): Promise<Toplama> {
  const kanalVeri = await apiIste(
    "channels",
    { part: "snippet,statistics,contentDetails", id: kanalId },
    anahtar,
    getir,
  );
  const kanal = Array.isArray(kanalVeri?.items) ? kanalVeri.items[0] : null;
  if (!kanal) {
    throw new PlatformHatasi("bulunamadi", "YouTube kanalı bulunamadı");
  }
  const hesap = kanalOzeti(kanal);
  const uploads = kanal?.contentDetails?.relatedPlaylists?.uploads;
  const kimlikler: string[] = [];
  let tam = true;
  if (typeof uploads === "string" && uploads !== "") {
    let sayfaToken: string | undefined = undefined;
    for (let sayfa = 0; sayfa < AZAMI_SAYFA; sayfa++) {
      const parametreler: Record<string, string> = {
        part: "contentDetails",
        playlistId: uploads,
        maxResults: "50",
      };
      if (sayfaToken !== undefined) parametreler.pageToken = sayfaToken;
      let veri: any;
      try {
        veri = await apiIste("playlistItems", parametreler, anahtar, getir);
      } catch (e) {
        // Boş kanalın listesi 404 döner; sonraki sayfalarda ise liste yarım kalmıştır.
        if (e instanceof PlatformHatasi && e.kod === "bulunamadi" && sayfa === 0) break;
        throw e;
      }
      const ogeler = Array.isArray(veri?.items) ? veri.items : [];
      for (const oge of ogeler) {
        const vid =
          oge?.contentDetails?.videoId ?? oge?.snippet?.resourceId?.videoId;
        if (typeof vid === "string" && vid !== "") kimlikler.push(vid);
      }
      const sonraki =
        typeof veri?.nextPageToken === "string" && veri.nextPageToken !== ""
          ? veri.nextPageToken
          : null;
      if (sonraki === null) {
        sayfaToken = undefined;
        break;
      }
      sayfaToken = sonraki;
      if (sayfa === AZAMI_SAYFA - 1) tam = false;
    }
  }
  const gonderiler: Gonderi[] = [];
  for (let i = 0; i < kimlikler.length; i += GRUP_BOYU) {
    const grup = kimlikler.slice(i, i + GRUP_BOYU);
    const veri = await apiIste(
      "videos",
      { part: "snippet,statistics,contentDetails", id: grup.join(",") },
      anahtar,
      getir,
    );
    const ogeler = Array.isArray(veri?.items) ? veri.items : [];
    const harita = new Map<string, any>();
    for (const v of ogeler) {
      if (typeof v?.id === "string") harita.set(v.id, v);
    }
    for (const id of grup) {
      const v = harita.get(id);
      if (v) gonderiler.push(gonderiYap(v));
    }
  }
  return { hesap, gonderiler, tam };
}
