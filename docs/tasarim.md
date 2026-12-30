# Sosyal medya paneli: tasarım

Tarih: 2026-12-29

## Amaç
Bir kişiye ait çok sayıda YouTube, TikTok ve Instagram hesabının izlenme, beğeni, yorum ve takipçi sayılarını tek ekranda görmek; video plan listesini aynı yerde tutmak.

## Hedefler
- Bütün hesaplar markaya göre gruplu, toplamlar ve günlük artış görünür.
- Bütün gönderiler tek listede; izlenme, beğeni, yorum ve tarihe göre sıralanır, marka ve platforma göre süzülür.
- Video planı: Fikir → Çekim → Kurgu → Yayınlandı.
- 15 dakikada bir kendiliğinden güncelleme, panel açıkken 4-5 dakikada bir tazeleme ve elle "Yenile".
- Her hesapta "Aç" düğmesi.

## Kapsam dışı
- X (Twitter).
- Ücretli araç veya ücretli API.
- Sosyal medya şifrelerini saklamak. Şifreler tarayıcının şifre yöneticisinde kalır.
- Panelden gönderi paylaşmak.
- Başka kullanıcılar: panel tek kişiliktir.

## Yaklaşımlar
1. **GitHub Pages + Supabase (seçildi).** Ücretsiz, bilgisayar kapalıyken de veri toplar, aynı alan adındaki diğer panelle aynı düzen.
2. Bilgisayarda çalışan uygulama: bilgisayar kapalıyken geçmiş boş kalır, telefondan açılmaz.
3. Yeni bir barındırma hizmeti: ek fayda getirmeden yeni bir hesap ve bakım yükü getirir.

## Parçalar
| Parça | Görev |
|---|---|
| `index.html`, `stil.css`, `js/` | Giriş ve dört ekran: Genel, Gönderiler, Video planı, Hesaplar |
| `js/veri.js` | Supabase ile konuşan tek dosya; `?demo=1` ile örnek veri döner |
| `supabase/migrations/` | Tablolar ve erişim kuralları |
| `supabase/functions/yenile` | Bütün hesapların verisini toplar (zamanlayıcı veya "Yenile") |
| `supabase/functions/baglan` | YouTube hesabı ekler; TikTok ve Instagram izin akışını yürütür |

## Görünüm
- Renkler panelin gorilinden (`resim/goril.jpg`) gelir: gece mavisi zemin, kehribar vurgu. Açık ve koyu tema var.
- Genel ekranda her marka bir raftır: solda logosu ve hesapları, sağda son videolarının kapakları. Markasız hesap kendi adı ve resmiyle ayrı raf olur.
- Aynı videonun farklı platformlardaki gönderileri tek video sayılır (`js/videolar.js`). Eşleşme yalnızca aynı marka içinde, başlığın başından ya da aynı gün geçen ortak cümleden yapılır; paylaşım saati tek başına yetmez. Bir videoda her hesaptan tek gönderi olur. Tutmayanı kullanıcı video penceresinden birleştirir ya da ayırır.
- Genel ekranın üstündeki “Dikkat” bölümü her hesabı kendi normaliyle (ortanca izlenme) karşılaştırır; son 14 güne bakar. Bağlantı sorunu, izlenmeyen hesap (en az 3 videonun yarısı 2 izlenmeyi geçmemişse; ilk 24 saat sayılmaz) tutan video (en az 500 izlenme ve normalin 4 katı; konmadığı platform varsa o da) ve tutan içerik türü yazılır. İçerik türü başlıktan anlaşılır: taraf seçtiren, soru soran ya da aynı emojiyle işaretlenen seri. Son 30 güne bakılır; iki yanda en az 4 video, 2 kat ortanca ve ikili karşılaştırmaların dörtte üçünde üstünlük yoksa bir şey denmez. Söyleyecek bir şey yoksa bölüm görünmez.
- “Haftanın en çok izlenenleri” son 7 günde yayınlananları platform platform sıralar, her birinde ilk 5. Daha eski bir videonun bu hafta aldığı izlenme burada görünmez.
- Marka logosu, bağlı hesaplarından birinin profil resmidir (`markalar.logo_hesap_id`); seçilmemişse YouTube, Instagram, TikTok sırasıyla ilk açılan resim kullanılır. `markalar.renk` artık kullanılmıyor.
- `stil.css` veya `js/` değişince `?v=` sayısı artırılır (`index.html` ve `js/` altındaki içe aktarmalar); yoksa tarayıcı eski dosyayla yenisini karıştırabilir.
- “12 dk önce güncellendi” yazıları sayfa yenilenmeden ilerler. Panel açılınca ve açık dururken dakikada bir sayılara bakılır: 4 dakikadan eskiyse platformlardan yeniden okutulur, yeni sayı geldiyse ekran kendiliğinden yenilenir; kullanıcı bir şey yazarken ya da pencere açıkken beklenir.

## Veri
- `markalar`, `hesaplar`, `gonderiler`: son durum.
- `gonderiler.grup`: yalnızca elle birleştirme ya da ayırma yapılınca dolar. Aynı grup birlikte, farklı gruplar ayrı durur; tarayıcının bu tabloda yazabildiği tek alandır.
- `hesap_gunluk`, `gonderi_gunluk`: gün başına bir satır; artışlar buradan hesaplanır. Gün sınırı Europe/Istanbul. Bugün yayınlanan videonun bütün izlenmesi bugünün artışıdır.
- YouTube kanal toplamı videoların sayacından geri kalabilir; videoların toplamı daha büyükse o yazılır.
- `video_plani`: plan kartları.
- `hesap_izinleri`, `izin_istekleri`: erişim anahtarları ve yarım kalan izin akışları. Tarayıcıdan hiçbir rolle okunamaz, yalnızca sunucu işlevleri okur.

## Güvenlik
- Kayıt olma kapalı. Ayrıca her tabloda satır erişimi yalnızca `panel_sahibi` tablosundaki kullanıcıya açık.
- Platform anahtarları Supabase'in gizli ayarlarında durur.
- `yenile`, zamanlayıcıdan gelen gizli başlığı ya da panel sahibinin oturumunu ister.
- İzin akışındaki `state` tek kullanımlık ve 10 dakika geçerlidir.

## Platform notları
- **YouTube:** herkese açık veri, API anahtarı yeter. Günlük 10.000 birim; kanal, liste ve video okumaları birer birim.
- **TikTok:** uygulama test modunda, en çok 10 hedef hesap. Erişim izni 2 saat, yenileme izni 180 gün geçerli; her yenilemede dönen yeni yenileme izni saklanır. Video listesinin test modunda çalıştığı ilk hesapla denenecek.
- **Instagram:** profesyonel hesap gerekir, Facebook sayfası gerekmez. Giriş Meta'nın "Unified login" yöntemiyle yapılır; tek girişte birden çok hesaba izin verilebilir. İzin süresizdir. Hesap profesyonele çevrilmeden önce paylaşılan gönderinin izlenmesi verilmez (hata 100/2108006), boş gösterilir. Rakamlar 48 saate kadar gecikebilir. Kaydırmalı albüm içindeki tek tek öğeler için ayrı veri yoktur.

## Hata davranışı
Bir hesabın hatası diğerlerini durdurmaz. Hata hesabın kartında yazıyla görünür; izin bittiyse "Yeniden bağla" çıkar. Alınamayan rakam sıfır değil boş gösterilir.
