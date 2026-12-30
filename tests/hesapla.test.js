import test from "node:test";
import assert from "node:assert/strict";
import {
  kisaSayi,
  artisYazi,
  toplam,
  suzVeSirala,
  gecenSure,
  guvenliBaglanti,
  logoAdaylari,
  sonGuncelleme,
} from "../js/hesapla.js";
import { ornekVeri } from "../js/ornek.js";
import { dikkatListesi, videolaraAyir } from "../js/videolar.js";

test("kisaSayi plan örnekleri", () => {
  assert.equal(kisaSayi(null), "–");
  assert.equal(kisaSayi(950), "950");
  assert.equal(kisaSayi(1240), "1,2 B");
  assert.equal(kisaSayi(31000), "31 B");
  assert.equal(kisaSayi(1250000), "1,3 Mn");
  assert.equal(kisaSayi(0), "0");
  assert.equal(kisaSayi(-1240), "-1,2 B");
});

test("artisYazi plan örnekleri", () => {
  assert.equal(artisYazi(null), "");
  assert.equal(artisYazi(0), "0");
  assert.equal(artisYazi(1240), "+1,2 B");
  assert.equal(artisYazi(-5), "-5");
  assert.equal(artisYazi(-1240), "-1,2 B");
});

test("toplam null değerleri atlar, hiç sayı yoksa null döner", () => {
  assert.equal(toplam([{ izlenme: 100 }, { izlenme: null }, { izlenme: 250 }], "izlenme"), 350);
  assert.equal(toplam([{ izlenme: null }, { izlenme: null }], "izlenme"), null);
  assert.equal(toplam([], "izlenme"), null);
  assert.equal(toplam([{ izlenme: null }, { izlenme: 0 }], "izlenme"), 0);
});

const ornekGonderiler = [
  {
    id: "a",
    platform: "youtube",
    marka_id: "m1",
    baslik: "İSTANBUL Gecesi",
    kullanici_adi: "kanal",
    yayin_tarihi: "2026-01-01T10:00:00.000Z",
    izlenme: 100,
    izlenme_artis: 10,
    begeni: 5,
    yorum: 2,
  },
  {
    id: "b",
    platform: "tiktok",
    marka_id: "m2",
    baslik: "IŞIK oyunu",
    kullanici_adi: "oyuncu",
    yayin_tarihi: "2026-01-03T10:00:00.000Z",
    izlenme: null,
    izlenme_artis: null,
    begeni: 20,
    yorum: null,
  },
  {
    id: "c",
    platform: "youtube",
    marka_id: "m2",
    baslik: "Üçüncü video",
    kullanici_adi: "kanal2",
    yayin_tarihi: "2026-01-02T10:00:00.000Z",
    izlenme: 300,
    izlenme_artis: -5,
    begeni: null,
    yorum: 5,
  },
  {
    id: "d",
    platform: "youtube",
    marka_id: "m1",
    baslik: "dördüncü",
    kullanici_adi: "kanal",
    yayin_tarihi: null,
    izlenme: 50,
    izlenme_artis: 20,
    begeni: 10,
    yorum: 1,
  },
];

const kimlikler = (liste) => liste.map((g) => g.id);

test("suzVeSirala girdiyi değiştirmez", () => {
  const kopya = structuredClone(ornekGonderiler);
  const sonuc = suzVeSirala(ornekGonderiler, { sirala: "izlenme", yon: "artan" });
  assert.deepEqual(ornekGonderiler, kopya);
  assert.notEqual(sonuc, ornekGonderiler);
  const azalan = suzVeSirala(ornekGonderiler, { sirala: "izlenme", yon: "azalan" });
  assert.deepEqual(ornekGonderiler, kopya);
  assert.notEqual(azalan, ornekGonderiler);
});

test("suzVeSirala platform, marka ve Türkçe arama ile süzer", () => {
  assert.deepEqual(kimlikler(suzVeSirala(ornekGonderiler, { platform: "youtube" })), ["c", "a", "d"]);
  assert.deepEqual(kimlikler(suzVeSirala(ornekGonderiler, { markaId: "m1" })), ["a", "d"]);
  assert.deepEqual(kimlikler(suzVeSirala(ornekGonderiler, { platform: "youtube", markaId: "m1" })), ["a", "d"]);
  assert.deepEqual(kimlikler(suzVeSirala(ornekGonderiler, { arama: "istanbul" })), ["a"]);
  assert.deepEqual(kimlikler(suzVeSirala(ornekGonderiler, { arama: "İSTANBUL" })), ["a"]);
  assert.deepEqual(kimlikler(suzVeSirala(ornekGonderiler, { arama: "ışık" })), ["b"]);
  assert.deepEqual(kimlikler(suzVeSirala(ornekGonderiler, { arama: "IŞIK" })), ["b"]);
  assert.deepEqual(kimlikler(suzVeSirala(ornekGonderiler, { arama: "olmayan" })), []);
});

test("suzVeSirala sıralar ve null'ları iki yönde de sonda tutar", () => {
  assert.deepEqual(
    kimlikler(suzVeSirala(ornekGonderiler, { sirala: "yayin_tarihi", yon: "azalan" })),
    ["b", "c", "a", "d"],
  );
  assert.deepEqual(
    kimlikler(suzVeSirala(ornekGonderiler, { sirala: "yayin_tarihi", yon: "artan" })),
    ["a", "c", "b", "d"],
  );
  assert.deepEqual(
    kimlikler(suzVeSirala(ornekGonderiler, { sirala: "izlenme", yon: "azalan" })),
    ["c", "a", "d", "b"],
  );
  assert.deepEqual(
    kimlikler(suzVeSirala(ornekGonderiler, { sirala: "izlenme", yon: "artan" })),
    ["d", "a", "c", "b"],
  );
  assert.deepEqual(
    kimlikler(suzVeSirala(ornekGonderiler, { sirala: "izlenme_artis", yon: "azalan" })),
    ["d", "a", "c", "b"],
  );
  assert.deepEqual(
    kimlikler(suzVeSirala(ornekGonderiler, { sirala: "izlenme_artis", yon: "artan" })),
    ["c", "a", "d", "b"],
  );
  assert.deepEqual(
    kimlikler(suzVeSirala(ornekGonderiler, { sirala: "begeni", yon: "azalan" })),
    ["b", "d", "a", "c"],
  );
  assert.deepEqual(
    kimlikler(suzVeSirala(ornekGonderiler, { sirala: "yorum", yon: "azalan" })),
    ["c", "a", "d", "b"],
  );
});

test("gecenSure örnekleri", () => {
  const simdi = new Date("2026-06-01T12:00:00.000Z");
  assert.equal(gecenSure(null, simdi), "hiç");
  assert.equal(gecenSure("2026-06-01T11:59:30.000Z", simdi), "az önce");
  assert.equal(gecenSure("2026-06-01T11:48:00.000Z", simdi), "12 dk önce");
  assert.equal(gecenSure("2026-06-01T09:00:00.000Z", simdi), "3 sa önce");
  assert.equal(gecenSure("2026-05-30T12:00:00.000Z", simdi), "2 gün önce");
  assert.equal(gecenSure("2026-06-01T12:05:00.000Z", simdi), "az önce");
});

test("sonGuncelleme en yeni zamanı bulur, güncellenmemiş hesabı saymaz", () => {
  const eski = "2026-06-01T09:00:00.000Z";
  const yeni = "2026-06-01T11:00:00.000Z";
  assert.equal(sonGuncelleme([{ son_guncelleme: yeni }, { son_guncelleme: null }, { son_guncelleme: eski }]), yeni);
  assert.equal(sonGuncelleme([{ son_guncelleme: null }]), null);
  assert.equal(sonGuncelleme([]), null);
});

test("guvenliBaglanti yalnızca https bağlantılara izin verir", () => {
  assert.equal(guvenliBaglanti("https://ornek.com/video/1"), "https://ornek.com/video/1");
  assert.equal(guvenliBaglanti("http://ornek.com/video/1"), null);
  assert.equal(guvenliBaglanti("javascript:alert(1)"), null);
  assert.equal(guvenliBaglanti("data:text/html,merhaba"), null);
  assert.equal(guvenliBaglanti("geçersiz adres"), null);
  assert.equal(guvenliBaglanti(""), null);
  assert.equal(guvenliBaglanti(null), null);
});

test("ornekVeri beklenen yapıyı ve kuralları sağlar", async () => {
  const veriKatmani = ornekVeri();
  assert.equal(await veriKatmani.oturumVar(), true);

  const veri = await veriKatmani.hepsiniGetir();
  assert.deepEqual(
    veri.markalar.map((m) => m.ad).sort(),
    ["Deneme", "KozmoLig", "Örnek Marka"].sort(),
  );
  assert.equal(veri.markalar.length, 3);
  assert.equal(veri.hesaplar.length, 7);
  assert.equal(veri.gonderiler.length, 48);
  assert.equal(veri.plan.length, 8);

  for (const alan of [
    "id",
    "marka_id",
    "platform",
    "kullanici_adi",
    "gorunen_ad",
    "profil_url",
    "avatar_url",
    "durum",
    "hata_mesaji",
    "takipci",
    "toplam_izlenme",
    "toplam_begeni",
    "gonderi_sayisi",
    "son_guncelleme",
    "takipci_artis",
    "izlenme_artis",
    "begeni_artis",
  ]) {
    assert.ok(alan in veri.hesaplar[0], `hesap sütunu eksik: ${alan}`);
  }
  for (const alan of [
    "id",
    "hesap_id",
    "marka_id",
    "platform",
    "kullanici_adi",
    "tur",
    "baslik",
    "url",
    "kapak_url",
    "yayin_tarihi",
    "izlenme",
    "begeni",
    "yorum",
    "paylasim",
    "kaydetme",
    "guncellendi",
    "izlenme_artis",
    "grup",
  ]) {
    assert.ok(alan in veri.gonderiler[0], `gönderi sütunu eksik: ${alan}`);
  }

  const yenidenBagla = veri.hesaplar.filter((h) => h.durum === "yeniden_bagla");
  assert.equal(yenidenBagla.length, 1);
  assert.ok(yenidenBagla[0].hata_mesaji && yenidenBagla[0].hata_mesaji.length > 0);
  assert.ok(veri.hesaplar.some((h) => h.takipci === null));
  assert.ok(veri.hesaplar.every((h) => h.avatar_url === null));
  assert.ok(veri.gonderiler.every((g) => g.kapak_url === null));
  assert.ok(veri.gonderiler.some((g) => g.izlenme === null));

  const htmlBaslik = veri.gonderiler.find((g) => g.baslik.includes("<b>HTML</b>"));
  assert.ok(htmlBaslik, "HTML içeren başlık yok");
  assert.match(htmlBaslik.baslik, /\p{Extended_Pictographic}/u);

  const geride = dikkatListesi(veri.hesaplar, videolaraAyir(veri.gonderiler)).filter((m) => m.tur === "geride");
  assert.deepEqual(geride.map((m) => [m.hesap.platform, m.diger.platform]), [["tiktok", "youtube"]]);
  assert.deepEqual(veri.trendler.map((t) => `${t.bolge} ${t.liste}`),
    ["tr kisa", "tr video", "tr tiktok", "dunya kisa", "dunya video", "dunya tiktok", "dunya instagram"]);

  const ikinci = await ornekVeri().hepsiniGetir();
  assert.deepEqual(ikinci, veri, "örnek veri her açılışta aynı olmalı");

  assert.equal(await veriKatmani.izinBaslat("tiktok", veri.markalar[0].id), "#hesaplar");
});

test("ornekVeri marka ekleme, güncelleme ve silme işlemleri", async () => {
  const v = ornekVeri();
  let veri = await v.hepsiniGetir();
  const eski = veri.markalar[0];

  await v.markaKaydet({ ad: "Yeni Marka" });
  veri = await v.hepsiniGetir();
  assert.equal(veri.markalar.length, 4);
  const yeni = veri.markalar.find((m) => m.ad === "Yeni Marka");
  assert.ok(yeni);
  assert.equal(yeni.logo_hesap_id, null);

  await v.markaKaydet({ id: eski.id, ad: "KozmoLig Güncel" });
  veri = await v.hepsiniGetir();
  assert.equal(veri.markalar.length, 4);
  const guncel = veri.markalar.find((m) => m.id === eski.id);
  assert.equal(guncel.ad, "KozmoLig Güncel");

  const deneme = veri.markalar.find((m) => m.ad === "Deneme");
  const hesapIdleri = veri.hesaplar.filter((h) => h.marka_id === deneme.id).map((h) => h.id);
  const gonderiIdleri = veri.gonderiler
    .filter((g) => hesapIdleri.includes(g.hesap_id))
    .map((g) => g.id);
  const planIdleri = veri.plan.filter((p) => p.marka_id === deneme.id).map((p) => p.id);
  assert.ok(hesapIdleri.length > 0);
  assert.ok(planIdleri.length > 0);

  await v.markaSil(deneme.id);
  veri = await v.hepsiniGetir();
  assert.equal(veri.markalar.length, 3);
  assert.ok(!veri.markalar.some((m) => m.id === deneme.id));
  for (const id of hesapIdleri) {
    assert.equal(veri.hesaplar.find((h) => h.id === id).marka_id, null);
  }
  for (const id of gonderiIdleri) {
    assert.equal(veri.gonderiler.find((g) => g.id === id).marka_id, null);
  }
  for (const id of planIdleri) {
    assert.equal(veri.plan.find((p) => p.id === id).marka_id, null);
  }
});

test("ornekVeri hesap taşıma ve silme işlemleri", async () => {
  const v = ornekVeri();
  let veri = await v.hepsiniGetir();
  const hesap = veri.hesaplar.find((h) => veri.gonderiler.some((g) => g.hesap_id === h.id));
  const hedefMarka = veri.markalar.find((m) => m.id !== hesap.marka_id);
  const hesapGonderileri = veri.gonderiler.filter((g) => g.hesap_id === hesap.id);

  await v.hesapTasi(hesap.id, hedefMarka.id);
  veri = await v.hepsiniGetir();
  assert.equal(veri.hesaplar.find((h) => h.id === hesap.id).marka_id, hedefMarka.id);
  for (const gonderi of veri.gonderiler.filter((g) => g.hesap_id === hesap.id)) {
    assert.equal(gonderi.marka_id, hedefMarka.id);
  }

  const oncekiGonderiSayisi = veri.gonderiler.length;
  await v.hesapSil(hesap.id);
  veri = await v.hepsiniGetir();
  assert.equal(veri.hesaplar.length, 6);
  assert.ok(!veri.hesaplar.some((h) => h.id === hesap.id));
  assert.equal(veri.gonderiler.length, oncekiGonderiSayisi - hesapGonderileri.length);
  assert.ok(!veri.gonderiler.some((g) => g.hesap_id === hesap.id));
});

test("ornekVeri YouTube hesabı ekleme ve izin başlatma", async () => {
  const v = ornekVeri();
  const veri = await v.hepsiniGetir();
  const marka = veri.markalar[0];

  await v.youtubeEkle("@yeni_kanal", marka.id);
  const sonra = await v.hepsiniGetir();
  assert.equal(sonra.hesaplar.length, 8);
  const yeni = sonra.hesaplar.find((h) => h.kullanici_adi === "yeni_kanal");
  assert.ok(yeni);
  assert.equal(yeni.platform, "youtube");
  assert.equal(yeni.marka_id, marka.id);
  assert.equal(yeni.durum, "bagli");
  assert.equal(yeni.avatar_url, null);

  assert.equal(await v.izinBaslat("instagram", marka.id), "#hesaplar");
});

test("ornekVeri plan kartı ekleme, güncelleme ve silme", async () => {
  const v = ornekVeri();
  let veri = await v.hepsiniGetir();
  const marka = veri.markalar[0];

  await v.planKaydet({
    baslik: "Yeni plan",
    notlar: "Not",
    marka_id: marka.id,
    platformlar: ["youtube", "tiktok"],
    durum: "cekim",
    hedef_tarih: "2027-01-15",
    sira: 12,
  });
  veri = await v.hepsiniGetir();
  assert.equal(veri.plan.length, 9);
  const yeni = veri.plan.find((p) => p.baslik === "Yeni plan");
  assert.ok(yeni);
  assert.equal(yeni.notlar, "Not");
  assert.equal(yeni.marka_id, marka.id);
  assert.deepEqual(yeni.platformlar, ["youtube", "tiktok"]);
  assert.equal(yeni.durum, "cekim");
  assert.equal(yeni.hedef_tarih, "2027-01-15");
  assert.equal(yeni.sira, 12);

  await v.planKaydet({
    id: yeni.id,
    baslik: "Güncel plan",
    notlar: "Yeni not",
    marka_id: null,
    platformlar: ["instagram"],
    durum: "yayinlandi",
    hedef_tarih: null,
    sira: 3,
  });
  veri = await v.hepsiniGetir();
  assert.equal(veri.plan.length, 9);
  const guncel = veri.plan.find((p) => p.id === yeni.id);
  assert.equal(guncel.baslik, "Güncel plan");
  assert.equal(guncel.notlar, "Yeni not");
  assert.equal(guncel.marka_id, null);
  assert.deepEqual(guncel.platformlar, ["instagram"]);
  assert.equal(guncel.durum, "yayinlandi");
  assert.equal(guncel.hedef_tarih, null);
  assert.equal(guncel.sira, 3);

  await v.planSil(yeni.id);
  veri = await v.hepsiniGetir();
  assert.equal(veri.plan.length, 8);
  assert.ok(!veri.plan.some((p) => p.id === yeni.id));
});

test("ornekVeri yenile, giriş ve çıkış işlevleri", async () => {
  const v = ornekVeri();
  const sonuc = await v.yenile();
  assert.deepEqual(sonuc, { basarili: 6, hatali: 0, atlanan: 1 });
  await v.girisYap("ornek@ornek.com", "sifre");
  await v.cikisYap();
  assert.equal(await v.oturumVar(), true);
});

test("veri.js supabase kütüphanesini modül yüklenirken içe aktarmaz", async () => {
  const modul = await import("../js/veri.js");
  assert.equal(typeof modul.supabaseVerisi, "function");
  const veriKatmani = modul.supabaseVerisi();
  for (const ad of [
    "oturumVar",
    "girisYap",
    "cikisYap",
    "hepsiniGetir",
    "yenile",
    "markaKaydet",
    "markaSil",
    "hesapTasi",
    "hesapSil",
    "youtubeEkle",
    "izinBaslat",
    "planKaydet",
    "planSil",
  ]) {
    assert.equal(typeof veriKatmani[ad], "function", `veri katmanı işlevi eksik: ${ad}`);
  }
});

test("logoAdaylari: seçilen hesap önce, sonra YouTube, Instagram, TikTok", () => {
  const hesap = (id, platform, ek = {}) => ({ id, platform, marka_id: "m", avatar_url: `https://x/${id}`, ...ek });
  const hesaplar = [
    hesap("t", "tiktok"), hesap("i", "instagram"), hesap("y", "youtube"),
    hesap("baska", "youtube", { marka_id: "n" }), hesap("bos", "youtube", { avatar_url: null }),
    hesap("guvensiz", "youtube", { avatar_url: "http://x/g" }),
  ];
  const kimlikler = (marka) => logoAdaylari(marka, hesaplar).map((h) => h.id);
  assert.deepEqual(kimlikler({ id: "m", logo_hesap_id: null }), ["y", "i", "t"]);
  assert.deepEqual(kimlikler({ id: "m", logo_hesap_id: "t" }), ["t", "y", "i"]);
  // Logosu seçilen hesap başka markaya taşındıysa seçim geçersizdir.
  assert.deepEqual(kimlikler({ id: "m", logo_hesap_id: "baska" }), ["y", "i", "t"]);
  assert.deepEqual(kimlikler({ id: "yok" }), []);
});

test("örnek veri marka logosunu saklar", async () => {
  const veri = ornekVeri();
  const { markalar: [marka], hesaplar } = await veri.hepsiniGetir();
  await veri.markaKaydet({ id: marka.id, ad: "Yeni ad", logo_hesap_id: hesaplar[1].id });
  const sonra = (await veri.hepsiniGetir()).markalar[0];
  assert.equal(sonra.ad, "Yeni ad");
  assert.equal(sonra.logo_hesap_id, hesaplar[1].id);
});
