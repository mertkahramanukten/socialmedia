// "Dikkat" maddelerinin yanında ne yapılacağını söyler. Menü adları platformların Türkçe yardım sayfalarından alındı.
export const PLATFORMDA = { youtube: "YouTube'da", tiktok: "TikTok'ta", instagram: "Instagram'da" };

const HESAP_KONTROL = {
  tiktok: [
    "TikTok profilinde kullanıcı adının altında “Önerilmeye uygun değil” yazıyor mu, bak. Yazıyorsa üstüne dokun, videoları gör ve İtiraz'a bas.",
    "Profil, ☰, TikTok Studio, Hesabı kontrol et yolunu izle. Sorunlu gönderinin yanında uyarı işareti çıkar.",
  ],
  instagram: [
    "Instagram ayarlarında Hesap Durumu'nu aç. İçeriğinin seni takip etmeyenlere önerilip önerilmediği orada yazar.",
  ],
  youtube: [
    "YouTube Studio'da İçerik'i aç. Videoların “Herkese açık” olduğuna ve yanlarında kısıtlama yazmadığına bak.",
  ],
};

const IZLENMEYEN = {
  tiktok: {
    kisa: "Profilinde “Önerilmeye uygun değil” yazıyor mu, bak. Adımlar için tıkla.",
    adimlar: [...HESAP_KONTROL.tiktok,
      "İzlenmeyen videolardan birini aç, gizliliği “Herkes” mi, bak.",
      "Uyarı yoksa sıradaki videoyu telefondan, TikTok uygulamasının içinden yükle. Sayı değişirse sorun yükleme yolunda olabilir."],
  },
  instagram: {
    kisa: "Hesap Durumu'na bak. Adımlar için tıkla.",
    adimlar: [...HESAP_KONTROL.instagram, "Hesabın gizli değil, herkese açık olduğuna bak."],
  },
  youtube: {
    kisa: "Videolar herkese açık mı, kısıtlama var mı, bak. Adımlar için tıkla.",
    adimlar: [...HESAP_KONTROL.youtube, "YouTube Studio, Analytics, İçerik yolunu izle. Video akışta hiç gösterilmediyse sorun dağıtımda, gösterilip geçildiyse videonun girişindedir."],
  },
};

const GERIDE = {
  tiktok: {
    kisa: "Hesap kısıtlı mı, videoda filigran var mı, bak. Adımlar için tıkla.",
    adimlar: [...HESAP_KONTROL.tiktok,
      "Videoda başka uygulamanın filigranı ya da logosu varsa temiz halini yükle. TikTok filigranlı videoyu özgün saymayabilir, o zaman önermez.",
      "Uyarı yoksa aynı videonun girişini ve ilk yazısını değiştirip TikTok'a öyle koy, sonra ikisini karşılaştır."],
  },
  instagram: {
    kisa: "Hesap Durumu'na ve videodaki filigrana bak. Adımlar için tıkla.",
    adimlar: [...HESAP_KONTROL.instagram,
      "Videoda başka uygulamanın filigranı varsa temiz halini yükle. Instagram filigranlı videoyu daha az öneriyor.",
      "Reels üç dakikayı geçmesin, daha uzunu önerilmiyor."],
  },
  youtube: {
    kisa: "İzleyenler kaydırıp geçiyor mu, bak. Adımlar için tıkla.",
    adimlar: [
      "YouTube Studio, Analytics, İçerik, Shorts yolunu izle. Kaç kişinin izlediğine, kaçının kaydırıp geçtiğine bak.",
      "Çoğu geçiyorsa ilk iki saniyeyi değiştir: en ilginç an en başta olsun.",
      ...HESAP_KONTROL.youtube],
  },
};

/** Maddenin önerisi: satırda görünen kısa cümle ve varsa pencerede açılan adımlar. Yapılacak bir şey yoksa null. */
export function oneriBul(madde) {
  if (madde.tur === "izlenmeyen") return madde.duzeldi ? null : IZLENMEYEN[madde.hesap.platform];
  if (madde.tur === "geride") return GERIDE[madde.hesap.platform];
  if (madde.tur === "tarz") return { kisa: "Sıradaki videoyu da bu türde çek.", adimlar: [] };
  if (madde.tur !== "tutan") return null;
  const eksik = madde.eksik.map(({ platform, benzer }) => (benzer
    ? `${PLATFORMDA[platform]} benzer adlı bir video var, aynısıysa tıkla ve birleştir.` : `${PLATFORMDA[platform]} yok, oraya da koy.`));
  return { kisa: eksik.join(" ") || "Aynı düzenle devamını çek.", adimlar: [] };
}
