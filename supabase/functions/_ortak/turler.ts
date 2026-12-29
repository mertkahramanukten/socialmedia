// Platform toplayıcılarının ortak türleri. Hem Deno (Supabase) hem Node (testler) çalıştırır:
// yalnızca silinebilir TypeScript sözdizimi kullan (enum ve parametre özelliği yok).

export type Platform = "youtube" | "tiktok" | "instagram";
export type GonderiTuru = "video" | "kisa" | "reel" | "gorsel" | "album";

/** Alınamayan sayı null olur, asla 0 yazılmaz. */
export type Sayi = number | null;

export interface HesapOzeti {
  harici_id: string;
  kullanici_adi: string | null;
  gorunen_ad: string | null;
  profil_url: string | null;
  avatar_url: string | null;
  takipci: Sayi;
  toplam_izlenme: Sayi;
  toplam_begeni: Sayi;
  gonderi_sayisi: Sayi;
}

export interface Gonderi {
  harici_id: string;
  tur: GonderiTuru;
  baslik: string;
  url: string | null;
  kapak_url: string | null;
  /** ISO 8601 */
  yayin_tarihi: string | null;
  izlenme: Sayi;
  begeni: Sayi;
  yorum: Sayi;
  paylasim: Sayi;
  kaydetme: Sayi;
}

export interface Toplama {
  hesap: HesapOzeti;
  gonderiler: Gonderi[];
  /** Bütün gönderiler okunduysa true. Yalnızca o zaman eksik gönderi "kaldırılmış" sayılır. */
  tam: boolean;
}

export interface Izin {
  erisim: string;
  /** ISO 8601; süresiz izinde null */
  erisim_bitis: string | null;
  yenileme: string | null;
  yenileme_bitis: string | null;
}

export type Getir = (girdi: string, ayar?: RequestInit) => Promise<Response>;

export type HataKodu = "izin_bitti" | "kota" | "bulunamadi" | "gecici";

export class PlatformHatasi extends Error {
  kod: HataKodu;
  constructor(kod: HataKodu, mesaj: string) {
    super(mesaj);
    this.name = "PlatformHatasi";
    this.kod = kod;
  }
}

/** API'ler sayıyı bazen metin olarak döndürür; sayı değilse null. */
export function sayi(deger: unknown): Sayi {
  if (deger === null || deger === undefined || deger === "") return null;
  const n = Number(deger);
  return Number.isFinite(n) ? n : null;
}
