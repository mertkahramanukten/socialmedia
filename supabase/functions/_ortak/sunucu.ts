// Sunucu işlevlerinin ortak parçaları: ayarlar, yetki, yanıtlar.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.121.0";
import type { TiktokAyar } from "./tiktok.ts";
import type { InstagramAyar } from "./instagram.ts";
import { ortam } from "./ortam.ts";

export type Db = SupabaseClient;

export const PANEL_ADRESI = Deno.env.get("PANEL_ADRESI") ?? "https://socialmedia.kahramanukten.com";
const DONUS_ADRESI = `${Deno.env.get("SUPABASE_URL")}/functions/v1/baglan`;

/** Kullanıcıya olduğu gibi gösterilebilecek hata. */
export class KullaniciHatasi extends Error {
  durum: number;
  constructor(mesaj: string, durum = 400) {
    super(mesaj);
    this.durum = durum;
  }
}

function gizli(ad: string, eksikse: string): string {
  const deger = ortam(ad);
  if (!deger) throw new KullaniciHatasi(eksikse, 503);
  return deger;
}

export const youtubeAnahtari = () => gizli("YOUTUBE_ANAHTARI", "YouTube anahtarı henüz tanımlanmadı.");

export const tiktokAyari = (): TiktokAyar => ({
  istemciAnahtari: gizli("TIKTOK_ISTEMCI_ANAHTARI", "TikTok uygulaması henüz tanımlanmadı."),
  istemciSirri: gizli("TIKTOK_ISTEMCI_SIRRI", "TikTok uygulaması henüz tanımlanmadı."),
  donusAdresi: DONUS_ADRESI,
});

// İki numara da gizli değildir: Meta'nın giriş adresinde açıkça görünür.
export const instagramAyari = (): InstagramAyar => ({
  uygulamaKimligi: "2130506464328619",
  yapilandirmaKimligi: "2130926090891982",
  // Supabase'e ilk harfi eksik adla kaydedildi; doğru ad eklenirse o öncelikli.
  uygulamaSirri: ortam("INSTAGRAM_UYGULAMA_SIRRI") ||
    gizli("NSTAGRAM_UYGULAMA_SIRRI", "Instagram uygulaması henüz tanımlanmadı."),
  donusAdresi: DONUS_ADRESI,
});

export function yoneticiDb(): Db {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** İstek panel sahibinin oturumuyla geldiyse kullanıcı kimliğini, değilse null döner. */
export async function sahipKimligi(istek: Request, db: Db): Promise<string | null> {
  const izin = istek.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!izin) return null;
  const { data, error } = await db.auth.getUser(izin);
  if (error || !data.user) return null;
  const { data: satir } = await db.from("panel_sahibi")
    .select("kullanici_id").eq("kullanici_id", data.user.id).maybeSingle();
  return satir ? data.user.id : null;
}

/** Zamanlayıcının gizli başlığı doğru mu? Süre farkı sızdırmadan karşılaştırır. */
export function zamanlayiciMi(istek: Request): boolean {
  const beklenen = Deno.env.get("ZAMANLAYICI_SIRRI") ?? "";
  const gelen = istek.headers.get("x-zamanlayici") ?? "";
  if (beklenen.length < 32 || gelen.length !== beklenen.length) return false;
  let fark = 0;
  for (let i = 0; i < beklenen.length; i++) fark |= beklenen.charCodeAt(i) ^ gelen.charCodeAt(i);
  return fark === 0;
}

const CORS = {
  "Access-Control-Allow-Origin": PANEL_ADRESI,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

export function yanit(govde: unknown, durum = 200): Response {
  return new Response(JSON.stringify(govde), {
    status: durum,
    headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export const onIstek = () => new Response(null, { status: 204, headers: CORS });

/** Beklenmeyen hatanın ayrıntısı yalnızca kayda yazılır. */
export function hataYaniti(hata: unknown): Response {
  if (hata instanceof KullaniciHatasi) return yanit({ hata: hata.message }, hata.durum);
  console.error(hata);
  return yanit({ hata: "Beklenmeyen bir sorun oldu. Birazdan yeniden dene." }, 500);
}
