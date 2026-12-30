# Sosyal medya paneli: iş planı

**Amaç:** YouTube, TikTok ve Instagram hesaplarının sayılarını toplayan, tek kişilik web paneli.
**Tasarım:** [tasarim.md](tasarim.md). Şema: `supabase/migrations/20261229000000_ilk_tablolar.sql`. Türler: `supabase/functions/_ortak/turler.ts`.

## Genel kurallar
- Derleme adımı ve npm paketi yok. Testler: `node --test tests/` (Node 24, `.ts` dosyalarını doğrudan çalıştırır).
- `supabase/functions/_ortak/*.ts` Deno ve Node'da çalışır: yalnızca silinebilir TypeScript, içe aktarmada `.ts` uzantısı, `Deno.*` yok. Ağ çağrısı yalnızca parametre olarak gelen `getir: Getir` ile.
- Alınamayan sayı `null`; asla 0 değil. Sayılar `sayi()` ile çevrilir.
- Hatalar `PlatformHatasi`: 401 veya geçersiz izin → `izin_bitti`; 429 veya kota → `kota`; yok → `bulunamadi`; kalan her şey → `gecici`. Hata mesajına anahtar, izin veya tam adres yazılmaz.
- Arayüz metinleri Türkçe. Veriden gelen metin sayfaya yalnızca `textContent` ile yazılır, `innerHTML` kullanılmaz. Bağlantılar yalnızca `https:` ise tıklanabilir.
- Hiçbir dosyaya anahtar yazılmaz.

## En olası sorunlar (her biri kendi görevinde test edilir)
1. Bir gönderinin sayısı gizli ya da gecikmeli: `null` gösterilir, toplam bozulmaz (1, 2, 3, 5).
2. 20 veya 50'den fazla gönderi: sayfalama hepsini getirir, sonsuz döngüye girmez (1, 2, 3).
3. TikTok yenileme izni her seferinde değişir: yenisi saklanır (2).
4. Hiç hesap veya gönderi yokken panel boş durum gösterir, hata vermez (5, 6).
5. Başlıkta HTML veya emoji: olduğu gibi yazı olarak görünür (6).

## Görev 1: YouTube toplayıcı
Dosyalar: `supabase/functions/_ortak/youtube.ts`, `tests/youtube.test.ts`
```ts
export async function youtubeKanalBul(girdi: string, anahtar: string, getir: Getir): Promise<HesapOzeti>
export async function youtubeTopla(kanalId: string, anahtar: string, getir: Getir): Promise<Toplama>
```
- Taban `https://www.googleapis.com/youtube/v3/`. `girdi`: `UC…` kimliği, `@ad`, `ad`, `youtube.com/@ad` veya `youtube.com/channel/UC…`. Kimlikse `id=`, değilse `forHandle=@ad`.
- `channels?part=snippet,statistics,contentDetails` → `playlistItems?part=contentDetails&maxResults=50` (uploads listesi, `pageToken`) → `videos?part=snippet,statistics,contentDetails&id=` (50'lik gruplar).
- En çok 10 sayfa (500 video). Hepsi okunduysa `tam: true`.
- `hiddenSubscriberCount` true ise `takipci: null`. `toplam_begeni: null`. Süre 180 saniye veya kısaysa `kisa`, değilse `video`; `P1DT2H3M4S` çözülür.
- `url`: `https://www.youtube.com/watch?v=<id>`. `kapak_url`: medium, yoksa default. `paylasim`, `kaydetme`: null.
- Boş kanalın uploads listesi 404 dönebilir: `gonderiler: []`, `tam: true`.
- 403 ve nedeni `quotaExceeded`/`rateLimitExceeded` → `kota`.

## Görev 2: TikTok toplayıcı
Dosyalar: `supabase/functions/_ortak/tiktok.ts`, `tests/tiktok.test.ts`
```ts
export interface TiktokAyar { istemciAnahtari: string; istemciSirri: string; donusAdresi: string }
export const TIKTOK_KAPSAM = "user.info.basic,user.info.profile,user.info.stats,video.list"
export function tiktokIzinAdresi(ayar: TiktokAyar, durumKodu: string): string
export async function tiktokKodDegistir(kod: string, ayar: TiktokAyar, getir: Getir, simdi?: Date): Promise<Izin>
export async function tiktokIzinYenile(yenileme: string, ayar: TiktokAyar, getir: Getir, simdi?: Date): Promise<Izin>
export async function tiktokTopla(erisim: string, getir: Getir): Promise<Toplama>
```
- İzin: `GET https://www.tiktok.com/v2/auth/authorize/` parametreleri `client_key, scope, redirect_uri, state, response_type=code, disable_auto_auth=1` (birden çok hesap için seçim ekranı hep çıksın).
- Kod/yenileme: `POST https://open.tiktokapis.com/v2/oauth/token/`, `application/x-www-form-urlencoded`; `grant_type` `authorization_code` (`code`, `redirect_uri`) veya `refresh_token` (`refresh_token`). Yanıt üst düzeyde: `access_token, expires_in, refresh_token, refresh_expires_in`. Hata `{error, error_description}` HTTP 200 ile de gelebilir; `invalid_grant` → `izin_bitti`.
- Hesap: `GET https://open.tiktokapis.com/v2/user/info/?fields=open_id,avatar_url,display_name,username,profile_deep_link,follower_count,likes_count,video_count` → `data.user`. `harici_id` = `open_id`. `toplam_izlenme: null` (veritabanı gönderilerden toplar).
- Videolar: `POST https://open.tiktokapis.com/v2/video/list/?fields=id,create_time,cover_image_url,share_url,video_description,title,duration,like_count,comment_count,share_count,view_count`, JSON gövde `{max_count: 20, cursor?}` → `data.videos, data.cursor, data.has_more`. En çok 25 sayfa; imleç değişmiyorsa dur.
- `tur: "video"`; başlık `title`, boşsa `video_description`. `create_time` saniye. `kaydetme: null`.
- Hata nesnesi `error.code`; `"ok"` başarıdır. `access_token_invalid`, `scope_not_authorized` → `izin_bitti`; `rate_limit_exceeded` → `kota`.

## Görev 3: Instagram toplayıcı
Dosyalar: `supabase/functions/_ortak/instagram.ts`, `tests/instagram.test.ts`
```ts
export interface InstagramAyar { uygulamaKimligi: string; uygulamaSirri: string; donusAdresi: string }
export const INSTAGRAM_KAPSAM = "instagram_business_basic,instagram_business_manage_insights"
export function instagramIzinAdresi(ayar: InstagramAyar, durumKodu: string): string
export async function instagramKodDegistir(kod: string, ayar: InstagramAyar, getir: Getir, simdi?: Date): Promise<Izin>
export async function instagramIzinYenile(erisim: string, getir: Getir, simdi?: Date): Promise<Izin>
export async function instagramTopla(erisim: string, getir: Getir): Promise<Toplama>
```
- İzin: `GET https://www.instagram.com/oauth/authorize` parametreleri `client_id, redirect_uri, response_type=code, scope, state, force_reauth=true`. Dönen koddaki sondaki `#_` atılır.
- Kod: `POST https://api.instagram.com/oauth/access_token` (form: `client_id, client_secret, grant_type=authorization_code, redirect_uri, code`). Yanıt `{data:[{access_token,…}]}` ya da üst düzey `{access_token}`: ikisi de kabul. Ardından `GET https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=&access_token=`.
- Yenileme: `GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=`. `Izin.yenileme` ve `yenileme_bitis` her zaman null.
- Hesap: `GET https://graph.instagram.com/v27.0/me?fields=user_id,username,name,profile_picture_url,followers_count,media_count` (yanıt düz ya da `{data:[…]}`). `harici_id` = `user_id`. `profil_url` = `https://www.instagram.com/<username>/`. `toplam_izlenme`, `toplam_begeni`: null.
- Gönderiler: `/v27.0/<user_id>/media?fields=id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count&limit=50`, `paging.cursors.after` ile; `paging.next` yoksa biter. En çok 2 sayfa (100 gönderi). `caption` veya `media_product_type` yüzünden HTTP 400 gelirse bu iki alan olmadan bir kez yeniden dene.
- Tür: `CAROUSEL_ALBUM` → `album`, `IMAGE` → `gorsel`, `VIDEO` → `reel`. Kapak: `thumbnail_url`, yoksa görselde `media_url`.
- Sayılar: `/v27.0/<media_id>/insights?metric=views,saved,shares` → `data[].name`, `data[].values[0].value`. Aynı anda en çok 5 istek. Tek gönderinin hatası o gönderinin sayılarını null bırakır, toplama sürer; `izin_bitti` ve `kota` ise yükselir.
- Hata nesnesi `error.code`: 190 → `izin_bitti`; 4, 17, 32, 613 → `kota`.

## Görev 4: Sunucu işlevleri (Claude yazar)
Dosyalar: `supabase/functions/yenile/index.ts`, `supabase/functions/baglan/index.ts`, `supabase/functions/trendler/index.ts`, `supabase/functions/_ortak/trendler.ts`, `supabase/functions/_ortak/sunucu.ts`, `supabase/migrations/20261229000100_zamanlayici.sql`

## Görev 5: Hesaplama, örnek veri ve veri katmanı
Dosyalar: `js/hesapla.js`, `js/ornek.js`, `js/veri.js`, `js/ayar.js`, `tests/hesapla.test.js`

`js/hesapla.js` (saf işlevler, ES modülü):
```js
export function kisaSayi(n)            // null → "–", 950 → "950", 1240 → "1,2 B", 31000 → "31 B", 1250000 → "1,3 Mn"
export function artisYazi(n)           // null → "", 0 → "0", 1240 → "+1,2 B", -5 → "-5"
export function toplam(satirlar, alan) // null değerler atlanır; hiç sayı yoksa null
export function suzVeSirala(gonderiler, { platform, markaId, arama, sirala, yon })
  // sirala: "yayin_tarihi" | "izlenme" | "izlenme_artis" | "begeni" | "yorum"; yon: "azalan" | "artan"; null hep sonda; arama Türkçe küçük harfle; girdi dizisi değişmez
export function gecenSure(iso, simdi)  // "az önce", "12 dk önce", "3 sa önce", "2 gün önce"; null → "hiç"
export function guvenliBaglanti(url)   // https değilse null
```
`js/videolar.js` (saf işlevler):
```js
export function videolaraAyir(gonderiler)   // → [{ id, marka_id, baslik, yayin_tarihi, gonderiler, izlenme, izlenme_artis, begeni, yorum, paylasim }]
export function videoSuz(videolar, { platform, markaId, arama, sirala, yon }) // platform seçiliyse toplamlar yalnızca o platformdan
export function dikkatListesi(hesaplar, videolar, simdi) // tur: "baglanti" | "izlenmeyen" | "geride" | "tutan" | "tarz"
export function haftaninEnCoklari(hesaplar, videolar, simdi, adet) // → [{ platform, sayi, izlenme, liste: [{ g, video }] }]
export function videoAdi(baslik)            // ilk satır, etiketsiz
export function kisaAd(ad, sinir)           // cümle ya da kelime sonundan kısaltır
```
`js/veri.js` ve `js/ornek.js` aynı nesneyi üretir (`supabaseVerisi()` ve `ornekVeri()`):
```js
{
  oturumVar(): Promise<boolean>, girisYap(eposta, sifre): Promise<void>, cikisYap(): Promise<void>,
  hepsiniGetir(): Promise<{ markalar, hesaplar, gonderiler, plan, trendler }>,
  sonGuncelleme(): Promise<string | null>,   // en yeni son_guncelleme
  yenile(): Promise<{ basarili: number, hatali: number, atlanan: number }>,
  markaKaydet({ id?, ad, logo_hesap_id? }): Promise<void>, markaSil(id): Promise<void>,
  hesapTasi(hesapId, markaId): Promise<void>, hesapSil(hesapId): Promise<void>,
  youtubeEkle(girdi, markaId): Promise<void>, izinBaslat(platform, markaId): Promise<string>, // gidilecek adres
  videoGrupla(gruplar): Promise<void>,       // her iç dizi tek video olur: [[gönderi id, …], …]
  planKaydet({ id?, baslik, notlar, marka_id, platformlar, durum, hedef_tarih, sira }): Promise<void>, planSil(id): Promise<void>
}
```
- Alan adları `hesap_listesi`, `gonderi_listesi`, `markalar`, `video_plani` sütunlarıyla aynıdır.
- `veri.js`: `https://esm.sh/@supabase/supabase-js@2` yerine sürümü sabitlenmiş adres; listeler 1000'er satır sayfalanır; işlevler `functions.invoke("yenile")` ve `functions.invoke("baglan", { body: { islem: "youtube", girdi, marka_id } | { islem: "izin", platform, marka_id } })` ile çağrılır, `izin` yanıtı `{ adres }`. Sunucu hatası `{ hata }` metniyle gösterilir.
- `ayar.js`: `export const SUPABASE_ADRESI = ""; export const SUPABASE_ANAHTARI = "";` (herkese açık anahtar; proje açılınca doldurulur).

## Görev 6: Arayüz
Dosyalar: `index.html`, `stil.css`, `js/app.js`
- `?demo=1` varsa ya da `SUPABASE_ADRESI` boşsa `ornekVeri()`; üstte "Örnek veri" etiketi.
- Ekranlar adres sonundaki `#genel`, `#gonderiler`, `#plan`, `#hesaplar` ile açılır.
- 375 piksel genişlikte yatay kayma yok; açık ve koyu tema; klavyeyle kullanılabilir; dokunma hedefi en az 44 piksel.

## Görev 7: Yayın
Supabase projesi, kullanıcı, gizli ayarlar, işlevlerin yüklenmesi, `ayar.js`, HTTPS zorlaması, KozmoLig ile deneme.
