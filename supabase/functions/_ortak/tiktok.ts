import { PlatformHatasi, sayi } from "./turler.ts";
import type { Getir, Gonderi, HesapOzeti, Izin, Toplama } from "./turler.ts";

export interface TiktokAyar {
  istemciAnahtari: string;
  istemciSirri: string;
  donusAdresi: string;
}

export const TIKTOK_KAPSAM =
  "user.info.basic,user.info.profile,user.info.stats,video.list";

const IZIN_TABANI = "https://www.tiktok.com/v2/auth/authorize/";
const TOKEN_ADRESI = "https://open.tiktokapis.com/v2/oauth/token/";
const HESAP_ADRESI =
  "https://open.tiktokapis.com/v2/user/info/?fields=open_id,avatar_url,display_name,username,profile_deep_link,follower_count,likes_count,video_count";
const VIDEO_ADRESI =
  "https://open.tiktokapis.com/v2/video/list/?fields=id,create_time,cover_image_url,share_url,video_description,title,duration,like_count,comment_count,share_count,view_count";

export function tiktokIzinAdresi(ayar: TiktokAyar, durumKodu: string): string {
  const adres = new URL(IZIN_TABANI);
  adres.searchParams.set("client_key", ayar.istemciAnahtari);
  adres.searchParams.set("scope", TIKTOK_KAPSAM);
  adres.searchParams.set("redirect_uri", ayar.donusAdresi);
  adres.searchParams.set("state", durumKodu);
  adres.searchParams.set("response_type", "code");
  adres.searchParams.set("disable_auto_auth", "1");
  return adres.toString();
}

function kodEsle(kod: unknown): "izin_bitti" | "kota" | "bulunamadi" | "gecici" | null {
  if (typeof kod !== "string") return null;
  if (
    kod === "invalid_grant" ||
    kod === "access_token_invalid" ||
    kod === "scope_not_authorized" ||
    kod === "scope_permission_missed"
  ) {
    return "izin_bitti";
  }
  if (kod === "rate_limit_exceeded") return "kota";
  return null;
}

function durumEsle(durum: number): "izin_bitti" | "kota" | "bulunamadi" | "gecici" {
  if (durum === 401) return "izin_bitti";
  if (durum === 429) return "kota";
  if (durum === 404) return "bulunamadi";
  return "gecici";
}

function hataFirlat(kod: "izin_bitti" | "kota" | "bulunamadi" | "gecici"): never {
  const mesajlar = {
    izin_bitti: "TikTok izni geçersiz veya süresi doldu.",
    kota: "TikTok kotası aşıldı.",
    bulunamadi: "TikTok kaydı bulunamadı.",
    gecici: "TikTok isteği başarısız oldu.",
  };
  throw new PlatformHatasi(kod, mesajlar[kod]);
}

async function govdeOku(yanit: Response): Promise<any> {
  try {
    return await yanit.json();
  } catch {
    return {};
  }
}

function hataKoduBul(govde: any): string | null {
  if (govde && typeof govde === "object") {
    if (govde.error && typeof govde.error === "object") {
      if (typeof govde.error.code === "string") return govde.error.code;
    }
    if (typeof govde.error === "string") return govde.error;
  }
  return null;
}

function izinFromYanit(govde: any, simdi: Date): Izin {
  const erisim = typeof govde.access_token === "string" ? govde.access_token : "";
  if (!erisim) hataFirlat("gecici");
  const erisimSaniye = sayi(govde.expires_in);
  const yenileme =
    typeof govde.refresh_token === "string" && govde.refresh_token
      ? govde.refresh_token
      : null;
  const yenilemeSaniye = sayi(govde.refresh_expires_in);
  const erisimBitis = new Date(
    simdi.getTime() + (erisimSaniye ?? 0) * 1000,
  ).toISOString();
  const yenilemeBitis =
    yenileme !== null && yenilemeSaniye !== null
      ? new Date(simdi.getTime() + yenilemeSaniye * 1000).toISOString()
      : null;
  return {
    erisim,
    erisim_bitis: erisimBitis,
    yenileme,
    yenileme_bitis: yenilemeBitis,
  };
}

async function tokenIstek(
  govde: Record<string, string>,
  getir: Getir,
  simdi: Date,
): Promise<Izin> {
  let yanit: Response;
  try {
    yanit = await getir(TOKEN_ADRESI, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(govde).toString(),
    });
  } catch {
    hataFirlat("gecici");
  }
  const veri = await govdeOku(yanit);
  const kod = hataKoduBul(veri);
  if (kod && kod !== "ok") {
    hataFirlat(kodEsle(kod) ?? (yanit.ok ? "gecici" : durumEsle(yanit.status)));
  }
  if (!yanit.ok) hataFirlat(durumEsle(yanit.status));
  return izinFromYanit(veri, simdi);
}

export async function tiktokKodDegistir(
  kod: string,
  ayar: TiktokAyar,
  getir: Getir,
  simdi: Date = new Date(),
): Promise<Izin> {
  return tokenIstek(
    {
      client_key: ayar.istemciAnahtari,
      client_secret: ayar.istemciSirri,
      grant_type: "authorization_code",
      code: kod,
      redirect_uri: ayar.donusAdresi,
    },
    getir,
    simdi,
  );
}

export async function tiktokIzinYenile(
  yenileme: string,
  ayar: TiktokAyar,
  getir: Getir,
  simdi: Date = new Date(),
): Promise<Izin> {
  return tokenIstek(
    {
      client_key: ayar.istemciAnahtari,
      client_secret: ayar.istemciSirri,
      grant_type: "refresh_token",
      refresh_token: yenileme,
    },
    getir,
    simdi,
  );
}

function apiHatasi(yanit: Response, govde: any): void {
  const kod = hataKoduBul(govde);
  if (kod && kod !== "ok") {
    hataFirlat(kodEsle(kod) ?? (yanit.ok ? "gecici" : durumEsle(yanit.status)));
  }
  if (!yanit.ok) hataFirlat(durumEsle(yanit.status));
}

function videoCevir(v: any): Gonderi {
  const id = typeof v.id === "string" ? v.id : String(v.id ?? "");
  const baslik =
    typeof v.title === "string" && v.title.length > 0
      ? v.title
      : typeof v.video_description === "string"
        ? v.video_description
        : "";
  const saniye = sayi(v.create_time);
  const yayin =
    saniye !== null ? new Date(saniye * 1000).toISOString() : null;
  return {
    harici_id: id,
    tur: "video",
    baslik,
    url: typeof v.share_url === "string" ? v.share_url : null,
    kapak_url: typeof v.cover_image_url === "string" ? v.cover_image_url : null,
    yayin_tarihi: yayin,
    izlenme: sayi(v.view_count),
    begeni: sayi(v.like_count),
    yorum: sayi(v.comment_count),
    paylasim: sayi(v.share_count),
    kaydetme: null,
  };
}

function hesapCevir(u: any): HesapOzeti {
  return {
    harici_id: typeof u.open_id === "string" ? u.open_id : String(u.open_id ?? ""),
    kullanici_adi: typeof u.username === "string" ? u.username : null,
    gorunen_ad: typeof u.display_name === "string" ? u.display_name : null,
    profil_url: typeof u.profile_deep_link === "string" ? u.profile_deep_link : null,
    avatar_url: typeof u.avatar_url === "string" ? u.avatar_url : null,
    takipci: sayi(u.follower_count),
    toplam_izlenme: null,
    toplam_begeni: sayi(u.likes_count),
    gonderi_sayisi: sayi(u.video_count),
  };
}

export async function tiktokTopla(erisim: string, getir: Getir): Promise<Toplama> {
  const yetki = { Authorization: `Bearer ${erisim}` };

  let hesapYanit: Response;
  try {
    hesapYanit = await getir(HESAP_ADRESI, { method: "GET", headers: yetki });
  } catch {
    hataFirlat("gecici");
  }
  const hesapVeri = await govdeOku(hesapYanit);
  apiHatasi(hesapYanit, hesapVeri);
  const kullanici = hesapVeri?.data?.user;
  if (!kullanici) hataFirlat("bulunamadi");
  const hesap = hesapCevir(kullanici);

  const gonderiler: Gonderi[] = [];
  let imlec: number | null = null; // API tam sayı bekler (ms)
  let tam = false;

  for (let sayfa = 0; sayfa < 25; sayfa++) {
    const govde: Record<string, unknown> = { max_count: 20 };
    if (imlec !== null) govde.cursor = imlec;
    let yanit: Response;
    try {
      yanit = await getir(VIDEO_ADRESI, {
        method: "POST",
        headers: { ...yetki, "Content-Type": "application/json" },
        body: JSON.stringify(govde),
      });
    } catch {
      hataFirlat("gecici");
    }
    const veri = await govdeOku(yanit);
    apiHatasi(yanit, veri);
    const data = veri?.data ?? {};
    const videolar = Array.isArray(data.videos) ? data.videos : [];
    for (const v of videolar) gonderiler.push(videoCevir(v));
    const hasMore = data.has_more === true;
    const yeniImlec = sayi(data.cursor);
    if (!hasMore) {
      tam = true;
      break;
    }
    if (yeniImlec === null || yeniImlec === imlec) {
      tam = false;
      break;
    }
    imlec = yeniImlec;
    if (sayfa === 24) tam = false;
  }

  return { hesap, gonderiler, tam };
}
