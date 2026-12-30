import { sonGuncelleme } from "./hesapla.js?v=8";

const SIMDI = Date.now();
const GUN_MS = 24 * 60 * 60 * 1000;

const kimlik = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function gecmisTarih(gunOnce, ekSaat = 0) {
  return new Date(SIMDI - gunOnce * GUN_MS - ekSaat * 60 * 60 * 1000).toISOString();
}

function tarihYaz(gunFarki) {
  return new Date(SIMDI + gunFarki * GUN_MS).toISOString().slice(0, 10);
}

function youtubeBilgisi(girdi) {
  let metin = String(girdi ?? "").trim();
  metin = metin
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/^youtube\.com\//i, "");
  if (!metin) {
    return {
      kullanici_adi: "yeni_kanal",
      profil_url: "https://www.youtube.com/@yeni_kanal",
    };
  }
  if (metin.startsWith("channel/")) {
    const kimlikKismi = metin.slice("channel/".length).split(/[/?#]/)[0] || "yeni_kanal";
    return {
      kullanici_adi: kimlikKismi,
      profil_url: `https://www.youtube.com/channel/${kimlikKismi}`,
    };
  }
  const ad = metin.replace(/^@/, "").split(/[/?#]/)[0] || "yeni_kanal";
  return {
    kullanici_adi: ad,
    profil_url: `https://www.youtube.com/@${ad}`,
  };
}

function veriOlustur() {
  const markalar = [
    { id: kimlik(1), ad: "KozmoLig", logo_hesap_id: null, sira: 0, olusturuldu: gecmisTarih(400) },
    { id: kimlik(2), ad: "Örnek Marka", logo_hesap_id: null, sira: 1, olusturuldu: gecmisTarih(300) },
    { id: kimlik(3), ad: "Deneme", logo_hesap_id: null, sira: 2, olusturuldu: gecmisTarih(200) },
  ];

  const hesaplar = [
    {
      id: kimlik(101),
      marka_id: kimlik(1),
      platform: "youtube",
      kullanici_adi: "kozmolig",
      gorunen_ad: "KozmoLig",
      profil_url: "https://www.youtube.com/@kozmolig",
      avatar_url: null,
      durum: "bagli",
      hata_mesaji: null,
      takipci: 48200,
      toplam_izlenme: 1250000,
      toplam_begeni: 68400,
      gonderi_sayisi: 7,
      son_guncelleme: gecmisTarih(0, 1),
      takipci_artis: 320,
      izlenme_artis: 12400,
      begeni_artis: 640,
    },
    {
      id: kimlik(102),
      marka_id: kimlik(1),
      platform: "tiktok",
      kullanici_adi: "kozmolig",
      gorunen_ad: "KozmoLig",
      profil_url: "https://www.tiktok.com/@kozmolig",
      avatar_url: null,
      durum: "bagli",
      hata_mesaji: null,
      takipci: 31000,
      toplam_izlenme: 890000,
      toplam_begeni: 45200,
      gonderi_sayisi: 6,
      son_guncelleme: gecmisTarih(0, 2),
      takipci_artis: 180,
      izlenme_artis: 7300,
      begeni_artis: 290,
    },
    {
      id: kimlik(103),
      marka_id: kimlik(1),
      platform: "instagram",
      kullanici_adi: "kozmolig",
      gorunen_ad: "KozmoLig",
      profil_url: "https://www.instagram.com/kozmolig/",
      avatar_url: null,
      durum: "bagli",
      hata_mesaji: null,
      takipci: 12400,
      toplam_izlenme: 420000,
      toplam_begeni: 28900,
      gonderi_sayisi: 6,
      son_guncelleme: gecmisTarih(0, 3),
      takipci_artis: 95,
      izlenme_artis: 2100,
      begeni_artis: 130,
    },
    {
      id: kimlik(104),
      marka_id: kimlik(2),
      platform: "youtube",
      kullanici_adi: "ornekmarka",
      gorunen_ad: "Örnek Marka",
      profil_url: "https://www.youtube.com/@ornekmarka",
      avatar_url: null,
      durum: "bagli",
      hata_mesaji: null,
      takipci: null,
      toplam_izlenme: 310000,
      toplam_begeni: 15600,
      gonderi_sayisi: 6,
      son_guncelleme: gecmisTarih(0, 4),
      takipci_artis: null,
      izlenme_artis: 3100,
      begeni_artis: 120,
    },
    {
      id: kimlik(105),
      marka_id: kimlik(2),
      platform: "tiktok",
      kullanici_adi: "ornekmarka",
      gorunen_ad: "Örnek Marka",
      profil_url: "https://www.tiktok.com/@ornekmarka",
      avatar_url: null,
      durum: "yeniden_bagla",
      hata_mesaji: "TikTok erişim izni bitti. Hesabı yeniden bağla.",
      takipci: 9500,
      toplam_izlenme: 155000,
      toplam_begeni: 8900,
      gonderi_sayisi: 5,
      son_guncelleme: gecmisTarih(4, 2),
      takipci_artis: null,
      izlenme_artis: null,
      begeni_artis: null,
    },
    {
      id: kimlik(106),
      marka_id: kimlik(3),
      platform: "youtube",
      kullanici_adi: "deneme",
      gorunen_ad: "Deneme",
      profil_url: "https://www.youtube.com/@deneme",
      avatar_url: null,
      durum: "bagli",
      hata_mesaji: null,
      takipci: 1240,
      toplam_izlenme: 31000,
      toplam_begeni: 2100,
      gonderi_sayisi: 5,
      son_guncelleme: gecmisTarih(0, 5),
      takipci_artis: 45,
      izlenme_artis: 1200,
      begeni_artis: 80,
    },
    {
      id: kimlik(107),
      marka_id: kimlik(3),
      platform: "instagram",
      kullanici_adi: "deneme",
      gorunen_ad: "Deneme",
      profil_url: "https://www.instagram.com/deneme/",
      avatar_url: null,
      durum: "bagli",
      hata_mesaji: null,
      takipci: 760,
      toplam_izlenme: 12400,
      toplam_begeni: 950,
      gonderi_sayisi: 5,
      son_guncelleme: gecmisTarih(0, 6),
      takipci_artis: 12,
      izlenme_artis: -50,
      begeni_artis: 7,
    },
  ];

  const gonderiler = [];
  let gonderiNumarasi = 201;

  const ekle = (hesap, ozellik) => {
    const numara = gonderiNumarasi++;
    const pid = kimlik(numara);
    const {
      tur = "video",
      baslik,
      gun,
      ekSaat = 0,
      izlenme = null,
      artis = null,
      begeni = null,
      yorum = null,
      paylasim = null,
      kaydetme = null,
    } = ozellik;
    const sonParca = String(numara).padStart(9, "0");
    let url;
    if (hesap.platform === "youtube") {
      url = `https://www.youtube.com/watch?v=ornek${sonParca}`;
    } else if (hesap.platform === "tiktok") {
      url = `https://www.tiktok.com/@${hesap.kullanici_adi}/video/7${sonParca}`;
    } else {
      url = `https://www.instagram.com/p/ornek${sonParca}/`;
    }
    gonderiler.push({
      id: pid,
      hesap_id: hesap.id,
      marka_id: hesap.marka_id,
      platform: hesap.platform,
      kullanici_adi: hesap.kullanici_adi,
      tur,
      baslik,
      url,
      kapak_url: null,
      yayin_tarihi: gecmisTarih(gun, ekSaat),
      izlenme,
      begeni,
      yorum,
      paylasim,
      kaydetme,
      guncellendi: gecmisTarih(0, 1),
      izlenme_artis: artis,
      grup: null,
    });
  };

  const kozmoYoutube = hesaplar[0];
  ekle(kozmoYoutube, {
    tur: "video",
    baslik: "Yeni sezon <b>HTML</b> fragmanı 🎬🔥",
    gun: 1,
    ekSaat: 3,
    izlenme: 84000,
    artis: 12000,
    begeni: 4200,
    yorum: 310,
  });
  ekle(kozmoYoutube, {
    tur: "kisa",
    baslik: "5 dakikada takım kurulumu",
    gun: 3,
    izlenme: 52000,
    artis: 4300,
    begeni: 2100,
    yorum: 145,
  });
  ekle(kozmoYoutube, {
    tur: "video",
    baslik: "Haftalık maç özeti",
    gun: 6,
    izlenme: 146000,
    artis: 8200,
    begeni: 6800,
    yorum: 520,
  });
  ekle(kozmoYoutube, {
    tur: "video",
    baslik: "KozmoLig turnuva finali",
    gun: 10,
    izlenme: 310000,
    artis: 15400,
    begeni: 12400,
    yorum: 980,
  });
  ekle(kozmoYoutube, {
    tur: "kisa",
    baslik: "Kamera arkası",
    gun: 15,
    izlenme: 19000,
    artis: 700,
    begeni: 950,
    yorum: 40,
  });
  ekle(kozmoYoutube, {
    tur: "video",
    baslik: "Sezon özeti",
    gun: 21,
    izlenme: 220000,
    artis: 3100,
    begeni: 9800,
    yorum: 640,
  });
  ekle(kozmoYoutube, {
    tur: "kisa",
    baslik: "Yeni forma tanıtımı",
    gun: 30,
    izlenme: 31000,
    artis: 1100,
    begeni: 1500,
    yorum: 65,
  });

  const kozmoTiktok = hesaplar[1];
  ekle(kozmoTiktok, {
    baslik: "Yeni sezon <b>HTML</b> fragmanı 🎬🔥 Kaç gol olur, yaz bakalım #kozmolig",
    gun: 2,
    izlenme: 95000,
    artis: 8300,
    begeni: 5400,
    yorum: 210,
    paylasim: 320,
    kaydetme: 410,
  });
  ekle(kozmoTiktok, {
    baslik: "5 dakikada takım kurulumu, sen olsan kimi seçerdin? #takım",
    gun: 5,
    izlenme: 42000,
    artis: 1200,
    begeni: 2300,
    yorum: 95,
    paylasim: 80,
    kaydetme: 120,
  });
  ekle(kozmoTiktok, {
    baslik: "Yeni özellik denedik 👀",
    gun: 9,
    izlenme: 61000,
    artis: 3400,
    begeni: 3900,
    yorum: 180,
    paylasim: 150,
    kaydetme: 210,
  });
  ekle(kozmoTiktok, {
    baslik: "Takipçi soruları",
    gun: 14,
    izlenme: 18000,
    artis: 400,
    begeni: 1100,
    yorum: 60,
    paylasim: 35,
    kaydetme: 55,
  });
  ekle(kozmoTiktok, {
    baslik: "Final gecesi özet",
    gun: 22,
    izlenme: 130000,
    artis: 6100,
    begeni: 7100,
    yorum: 340,
    paylasim: 270,
    kaydetme: 330,
  });
  ekle(kozmoTiktok, {
    baslik: "Hafta sonu planı",
    gun: 34,
    izlenme: 27000,
    artis: 900,
    begeni: 1600,
    yorum: 75,
    paylasim: 50,
    kaydetme: 90,
  });

  const kozmoInstagram = hesaplar[2];
  ekle(kozmoInstagram, {
    tur: "reel",
    baslik: "Yeni sezon <b>HTML</b> fragmanı 🎬🔥\n\nKaç gol olur, yaz bakalım.",
    gun: 2,
    izlenme: 54000,
    artis: 2800,
    begeni: 4200,
    yorum: 150,
    paylasim: 90,
    kaydetme: 160,
  });
  ekle(kozmoInstagram, {
    tur: "gorsel",
    baslik: "Kadro tanıtımı",
    gun: 7,
    izlenme: 12000,
    artis: 350,
    begeni: 1800,
    yorum: 35,
  });
  ekle(kozmoInstagram, {
    tur: "album",
    baslik: "Haftanın kareleri",
    gun: 12,
    izlenme: 8600,
    artis: 210,
    begeni: 900,
    yorum: 18,
  });
  ekle(kozmoInstagram, {
    tur: "reel",
    baslik: "Soyunma odası enerjisi",
    gun: 18,
    izlenme: 33000,
    artis: 1500,
    begeni: 2600,
    yorum: 80,
  });
  ekle(kozmoInstagram, {
    tur: "gorsel",
    baslik: "Yeni sezon afişi",
    gun: 25,
    izlenme: 15000,
    artis: 600,
    begeni: 2100,
    yorum: 44,
  });
  ekle(kozmoInstagram, {
    tur: "reel",
    baslik: "Taraftar mesajları",
    gun: 40,
    izlenme: 41000,
    artis: 1300,
    begeni: 3100,
    yorum: 95,
  });

  const ornekYoutube = hesaplar[3];
  ekle(ornekYoutube, {
    baslik: "Ürün tanıtımı",
    gun: 4,
    izlenme: 76000,
    artis: 3200,
    begeni: 2900,
    yorum: 120,
  });
  ekle(ornekYoutube, {
    baslik: "Kutu açılışı",
    gun: 8,
    izlenme: null,
    artis: null,
    begeni: 1100,
    yorum: null,
  });
  ekle(ornekYoutube, {
    tur: "kisa",
    baslik: "İpucu #1",
    gun: 13,
    izlenme: 14000,
    artis: 450,
    begeni: 620,
    yorum: 20,
  });
  ekle(ornekYoutube, {
    baslik: "Nasıl yapılır?",
    gun: 20,
    izlenme: 52000,
    artis: 2100,
    begeni: 1900,
    yorum: 88,
  });
  ekle(ornekYoutube, {
    tur: "kisa",
    baslik: "İpucu #2",
    gun: 28,
    izlenme: 9500,
    artis: 300,
    begeni: 410,
    yorum: 12,
  });
  ekle(ornekYoutube, {
    baslik: "Sık sorulan sorular",
    gun: 45,
    izlenme: 24000,
    artis: 750,
    begeni: 980,
    yorum: 37,
  });

  const ornekTiktok = hesaplar[4];
  ekle(ornekTiktok, {
    baslik: "Yeni ürün geliyor 🚀",
    gun: 3,
    izlenme: 44000,
    artis: 1800,
    begeni: 2600,
    yorum: 70,
    paylasim: 55,
    kaydetme: 90,
  });
  ekle(ornekTiktok, {
    baslik: "Kampanya duyurusu",
    gun: 6,
    izlenme: 31000,
    artis: null,
    begeni: 1500,
    yorum: 40,
    paylasim: 30,
    kaydetme: 45,
  });
  ekle(ornekTiktok, {
    baslik: "Müşteri yorumları",
    gun: 12,
    izlenme: null,
    artis: null,
    begeni: 800,
    yorum: null,
    paylasim: null,
    kaydetme: null,
  });
  ekle(ornekTiktok, {
    baslik: "Hızlı soru cevap",
    gun: 19,
    izlenme: 17000,
    artis: 520,
    begeni: 950,
    yorum: 28,
    paylasim: 20,
    kaydetme: 35,
  });
  ekle(ornekTiktok, {
    baslik: "Hafta sonu fırsatı",
    gun: 31,
    izlenme: 12000,
    artis: 310,
    begeni: 600,
    yorum: 15,
    paylasim: 12,
    kaydetme: 22,
  });

  const denemeYoutube = hesaplar[5];
  ekle(denemeYoutube, {
    baslik: "İlk video",
    gun: 2,
    izlenme: 12300,
    artis: 900,
    begeni: 540,
    yorum: 31,
  });
  ekle(denemeYoutube, {
    tur: "kisa",
    baslik: "Kısa deneme",
    gun: 9,
    izlenme: null,
    artis: null,
    begeni: 120,
    yorum: null,
  });
  ekle(denemeYoutube, {
    baslik: "Deneme yayını",
    gun: 16,
    izlenme: 8600,
    artis: 210,
    begeni: 390,
    yorum: 17,
  });
  ekle(denemeYoutube, {
    baslik: "Ekipman incelemesi",
    gun: 27,
    izlenme: 15400,
    artis: 610,
    begeni: 720,
    yorum: 40,
  });
  ekle(denemeYoutube, {
    tur: "kisa",
    baslik: "Bir dakikada özet",
    gun: 50,
    izlenme: 4200,
    artis: 130,
    begeni: 210,
    yorum: 8,
  });

  const denemeInstagram = hesaplar[6];
  ekle(denemeInstagram, {
    tur: "reel",
    baslik: "Günlük vlog",
    gun: 5,
    izlenme: 1,
    artis: 0,
    begeni: 480,
    yorum: 14,
    paylasim: 30,
    kaydetme: 22,
  });
  ekle(denemeInstagram, {
    tur: "gorsel",
    baslik: "Ofis köşesi",
    gun: 11,
    izlenme: 0,
    artis: 0,
    begeni: 210,
    yorum: 5,
  });
  ekle(denemeInstagram, {
    tur: "album",
    baslik: "Hafta sonu",
    gun: 13,
    izlenme: 2,
    artis: 0,
    begeni: 320,
    yorum: 9,
  });
  ekle(denemeInstagram, {
    tur: "reel",
    baslik: "Mini tanıtım",
    gun: 24,
    izlenme: null,
    artis: null,
    begeni: 150,
    yorum: null,
  });
  ekle(denemeInstagram, {
    tur: "gorsel",
    baslik: "Yeni düzen",
    gun: 38,
    izlenme: 5100,
    artis: 150,
    begeni: 260,
    yorum: 7,
  });

  // Aynı videolar YouTube'da izlenip TikTok'ta geride kalıyor: Dikkat bölümündeki öneri görünsün.
  [["Dolap düzeni nasıl olur", 21000, 140], ["Mutfakta beş dakika", 18000, 95], ["Eski koltuğa yeni yüz", 26000, 210], ["Balkonda küçük bahçe", 15000, 88]]
    .forEach(([baslik, youtube, tiktok], i) => {
      ekle(ornekYoutube, { tur: "kisa", baslik, gun: 5 + 2 * i, izlenme: youtube, begeni: Math.round(youtube / 30), yorum: 12 });
      ekle(ornekTiktok, { baslik, gun: 5 + 2 * i, izlenme: tiktok, begeni: 4, yorum: 0 });
    });

  for (const hesap of hesaplar) {
    const kendiGonderileri = gonderiler.filter((g) => g.hesap_id === hesap.id);
    hesap.gonderi_sayisi = kendiGonderileri.length;
    hesap.toplam_izlenme = toplamSayi(kendiGonderileri, "izlenme");
    hesap.toplam_begeni = toplamSayi(kendiGonderileri, "begeni");
  }

  const plan = [
    {
      id: kimlik(301),
      baslik: "Yeni sezon tanıtım videosu",
      notlar: "Kısa kesitler ve final maçı öne çıksın.",
      marka_id: kimlik(1),
      platformlar: ["youtube", "tiktok", "instagram"],
      durum: "fikir",
      hedef_tarih: tarihYaz(10),
      sira: 0,
      olusturuldu: gecmisTarih(40),
    },
    {
      id: kimlik(302),
      baslik: "Haftalık maç özeti #12",
      notlar: "Maç sonu röportaj eklenecek.",
      marka_id: kimlik(1),
      platformlar: ["youtube"],
      durum: "cekim",
      hedef_tarih: tarihYaz(3),
      sira: 1,
      olusturuldu: gecmisTarih(35),
    },
    {
      id: kimlik(303),
      baslik: "Kamera arkası kısa",
      notlar: "",
      marka_id: kimlik(1),
      platformlar: ["tiktok", "instagram"],
      durum: "kurgu",
      hedef_tarih: tarihYaz(1),
      sira: 2,
      olusturuldu: gecmisTarih(30),
    },
    {
      id: kimlik(304),
      baslik: "Ürün tanıtımı: yeni koleksiyon",
      notlar: "Ürün linki açıklamaya.",
      marka_id: kimlik(2),
      platformlar: ["youtube", "instagram"],
      durum: "cekim",
      hedef_tarih: tarihYaz(7),
      sira: 3,
      olusturuldu: gecmisTarih(25),
    },
    {
      id: kimlik(305),
      baslik: "Müşteri hikayeleri",
      notlar: "Üç müşteriyle kısa röportaj.",
      marka_id: kimlik(2),
      platformlar: ["tiktok"],
      durum: "fikir",
      hedef_tarih: null,
      sira: 4,
      olusturuldu: gecmisTarih(20),
    },
    {
      id: kimlik(306),
      baslik: "Kutu açılışı: yeni sezon",
      notlar: "Işık düzeni kontrol edilecek.",
      marka_id: kimlik(2),
      platformlar: ["youtube", "tiktok"],
      durum: "yayinlandi",
      hedef_tarih: tarihYaz(-2),
      sira: 5,
      olusturuldu: gecmisTarih(15),
    },
    {
      id: kimlik(307),
      baslik: "Deneme yayını",
      notlar: "Teknik test.",
      marka_id: kimlik(3),
      platformlar: ["youtube"],
      durum: "fikir",
      hedef_tarih: null,
      sira: 6,
      olusturuldu: gecmisTarih(10),
    },
    {
      id: kimlik(308),
      baslik: "Haftalık vlog",
      notlar: "Hafta sonu çekilecek.",
      marka_id: kimlik(3),
      platformlar: ["instagram"],
      durum: "kurgu",
      hedef_tarih: tarihYaz(5),
      sira: 7,
      olusturuldu: gecmisTarih(5),
    },
  ];

  return { markalar, hesaplar, gonderiler, plan, trendler: ornekTrendler() };
}

function ornekTrendler() {
  const basliklar = ["Kapıyı açınca gördüğüne inanamadı", "Bir dakikada üç tarif", "Hangisi daha hızlı?", "Köpeğin ilk kar günü", "Bu numarayı kimse bilmiyor",
    "Sağlıklı mı, sağlıksız mı?", "Final sahnesi", "Komşunun bahçesindeki sır", "Kaç tane saydın?", "Sonunu bekle"];
  const liste = (bolge, ad, adet, enCok, sonra = 5) => ({
    bolge, liste: ad, guncellendi: gecmisTarih(0, sonra),
    satirlar: basliklar.slice(0, adet).map((baslik, i) => ({
      baslik: i === 3 && ad === "tiktok" ? "" : baslik, kanal: `@ornekhesap${i + 1}`, url: "https://example.com/", kapak_url: null,
      izlenme: Math.round(enCok / (1 + i * 0.6)), yayin_tarihi: ad === "instagram" ? null : gecmisTarih(1 + (i % 6)),
    })),
  });
  return [liste("tr", "kisa", 10, 5_600_000), liste("tr", "video", 10, 8_000_000), liste("tr", "tiktok", 6, 3_200_000, 50),
    liste("dunya", "kisa", 10, 172_000_000), liste("dunya", "video", 10, 64_000_000), liste("dunya", "tiktok", 10, 19_700_000), liste("dunya", "instagram", 10, 83_600_000)];
}

function toplamSayi(satirlar, alan) {
  let toplamDeger = 0;
  let bulundu = false;
  for (const satir of satirlar) {
    const deger = satir[alan];
    if (deger === null || deger === undefined) continue;
    toplamDeger += deger;
    bulundu = true;
  }
  return bulundu ? toplamDeger : null;
}

export function ornekVeri() {
  const durum = veriOlustur();
  let sonKimlik = 900;
  const yeniKimlik = () => kimlik(++sonKimlik);

  return {
    async oturumVar() {
      return true;
    },

    async girisYap() {},

    async cikisYap() {},

    async hepsiniGetir() {
      return {
        markalar: durum.markalar.map((m) => ({ ...m })),
        hesaplar: durum.hesaplar.map((h) => ({ ...h })),
        gonderiler: durum.gonderiler.map((g) => ({ ...g })),
        plan: durum.plan.map((p) => ({ ...p, platformlar: [...p.platformlar] })),
        trendler: durum.trendler.map((t) => ({ ...t })),
      };
    },

    async sonGuncelleme() {
      return sonGuncelleme(durum.hesaplar);
    },

    async yenile() {
      let basarili = 0;
      let hatali = 0;
      let atlanan = 0;
      for (const hesap of durum.hesaplar) {
        if (hesap.durum === "yeniden_bagla") {
          atlanan += 1;
          continue;
        }
        if (hesap.durum === "hata") {
          hatali += 1;
          continue;
        }
        basarili += 1;
        hesap.son_guncelleme = new Date().toISOString();
      }
      return { basarili, hatali, atlanan };
    },

    async markaKaydet({ id: markaId, ad, logo_hesap_id } = {}) {
      if (markaId) {
        const mevcut = durum.markalar.find((m) => m.id === markaId);
        if (!mevcut) throw new Error("Marka bulunamadı.");
        if (ad !== undefined) mevcut.ad = ad;
        if (logo_hesap_id !== undefined) mevcut.logo_hesap_id = logo_hesap_id;
        return;
      }
      if (!ad) throw new Error("Marka adı gerekli.");
      const enBuyukSira = durum.markalar.reduce((e, m) => Math.max(e, Number(m.sira) || 0), -1);
      durum.markalar.push({
        id: yeniKimlik(),
        ad,
        logo_hesap_id: null,
        sira: enBuyukSira + 1,
        olusturuldu: new Date().toISOString(),
      });
    },

    async markaSil(markaId) {
      const sira = durum.markalar.findIndex((m) => m.id === markaId);
      if (sira === -1) return;
      durum.markalar.splice(sira, 1);
      for (const hesap of durum.hesaplar) {
        if (hesap.marka_id === markaId) hesap.marka_id = null;
      }
      for (const gonderi of durum.gonderiler) {
        if (gonderi.marka_id === markaId) gonderi.marka_id = null;
      }
      for (const kart of durum.plan) {
        if (kart.marka_id === markaId) kart.marka_id = null;
      }
    },

    async hesapTasi(hesapId, markaId) {
      const hesap = durum.hesaplar.find((h) => h.id === hesapId);
      if (!hesap) throw new Error("Hesap bulunamadı.");
      hesap.marka_id = markaId ?? null;
      for (const gonderi of durum.gonderiler) {
        if (gonderi.hesap_id === hesapId) gonderi.marka_id = hesap.marka_id;
      }
    },

    async hesapSil(hesapId) {
      const sira = durum.hesaplar.findIndex((h) => h.id === hesapId);
      if (sira === -1) return;
      durum.hesaplar.splice(sira, 1);
      for (let i = durum.gonderiler.length - 1; i >= 0; i -= 1) {
        if (durum.gonderiler[i].hesap_id === hesapId) durum.gonderiler.splice(i, 1);
      }
    },

    async youtubeEkle(girdi, markaId) {
      const bilgi = youtubeBilgisi(girdi);
      durum.hesaplar.push({
        id: yeniKimlik(),
        marka_id: markaId ?? null,
        platform: "youtube",
        kullanici_adi: bilgi.kullanici_adi,
        gorunen_ad: bilgi.kullanici_adi,
        profil_url: bilgi.profil_url,
        avatar_url: null,
        durum: "bagli",
        hata_mesaji: null,
        takipci: null,
        toplam_izlenme: null,
        toplam_begeni: null,
        gonderi_sayisi: 0,
        son_guncelleme: null,
        takipci_artis: null,
        izlenme_artis: null,
        begeni_artis: null,
      });
    },

    async izinBaslat() {
      return "#hesaplar";
    },

    async videoGrupla(gruplar) {
      for (const kimlikler of gruplar) {
        const grup = yeniKimlik();
        for (const gonderi of durum.gonderiler) {
          if (kimlikler.includes(gonderi.id)) gonderi.grup = grup;
        }
      }
    },

    async planKaydet(kayit = {}) {
      const {
        id: planId,
        baslik,
        notlar,
        marka_id,
        platformlar,
        durum: planDurumu,
        hedef_tarih,
        sira,
      } = kayit;
      if (planId) {
        const mevcut = durum.plan.find((p) => p.id === planId);
        if (!mevcut) throw new Error("Plan bulunamadı.");
        if (baslik !== undefined) mevcut.baslik = baslik;
        if (notlar !== undefined) mevcut.notlar = notlar ?? "";
        if (marka_id !== undefined) mevcut.marka_id = marka_id;
        if (platformlar !== undefined) {
          mevcut.platformlar = Array.isArray(platformlar) ? [...platformlar] : [];
        }
        if (planDurumu !== undefined) mevcut.durum = planDurumu;
        if (hedef_tarih !== undefined) mevcut.hedef_tarih = hedef_tarih;
        if (sira !== undefined) mevcut.sira = sira;
        return;
      }
      const enBuyukSira = durum.plan.reduce((e, p) => Math.max(e, Number(p.sira) || 0), -1);
      durum.plan.push({
        id: yeniKimlik(),
        baslik: baslik ?? "Yeni plan",
        notlar: notlar ?? "",
        marka_id: marka_id ?? null,
        platformlar: Array.isArray(platformlar) ? [...platformlar] : [],
        durum: planDurumu ?? "fikir",
        hedef_tarih: hedef_tarih ?? null,
        sira: sira ?? enBuyukSira + 1,
        olusturuldu: new Date().toISOString(),
      });
    },

    async planSil(planId) {
      const sira = durum.plan.findIndex((p) => p.id === planId);
      if (sira === -1) return;
      durum.plan.splice(sira, 1);
    },
  };
}
