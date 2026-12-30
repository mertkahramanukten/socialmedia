import { SUPABASE_ADRESI } from "./ayar.js";
import { artisYazi, gecenSure, guvenliBaglanti, kisaSayi, logoAdaylari, sonGuncelleme, toplam } from "./hesapla.js?v=8";
import { oneriBul, PLATFORMDA } from "./oneriler.js?v=8";
import { dikkatListesi, haftaninEnCoklari, kisaAd, videoAdi, videolaraAyir, videoSuz } from "./videolar.js?v=8";

const PLATFORMLAR = { youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram" };
const DURUMLAR = { fikir: "Fikir", cekim: "Çekim", kurgu: "Kurgu", yayinlandi: "Yayınlandı" };
const SIRALAMALAR = { yayin_tarihi: "Tarih", izlenme: "İzlenme", izlenme_artis: "Bugünkü artış", begeni: "Beğeni", yorum: "Yorum" };
const BAGLANTI_MESAJLARI = {
  tamam: "Hesap bağlandı.",
  eksik: "Bazı hesaplar bağlandı, bazıları okunamadı. Eksik olanı yeniden bağla.",
  iptal: "Bağlama iptal edildi. Hesapta bir şey değişmedi.",
  sure: "Bağlama süresi doldu. Yeniden dene.",
  hata: "Hesap bağlanamadı. Birazdan yeniden dene.",
};
const SAYFA = 50;
const RAF_BOYU = 14;
const SAAT_ADIMI = 10_000;
const YENI_VERI_ARASI = 60_000;
const BAYAT_SAYILIR = 4 * 60_000;
const SIMGELER = {
  youtube: "M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.200C0 8.100 0 12 0 12s0 3.900.5 5.800a3 3 0 0 0 2.100 2.100c1.900.600 9.400.600 9.400.600s7.500 0 9.400-.600a3 3 0 0 0 2.100-2.100c.500-1.900.500-5.800.500-5.800s0-3.900-.500-5.800zM9.600 15.600V8.400l6.200 3.600z",
  tiktok: "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
  instagram: "M7 1h10a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H7a6 6 0 0 1-6-6V7a6 6 0 0 1 6-6zm0 2.200A3.800 3.800 0 0 0 3.200 7v10A3.800 3.800 0 0 0 7 20.800h10a3.800 3.800 0 0 0 3.800-3.800V7A3.800 3.800 0 0 0 17 3.200zm5 3.100a5.700 5.700 0 1 1 0 11.400 5.700 5.700 0 0 1 0-11.400zm0 2.200a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM18.100 4.600a1.350 1.350 0 1 1 0 2.700 1.350 1.350 0 0 1 0-2.700z",
};

const $ = (kimlik) => document.getElementById(kimlik);
const icerik = $("icerik");
const pencere = $("pencere");

const soru = new URLSearchParams(location.search);
const ornek = soru.has("demo") || !SUPABASE_ADRESI;
const veri = ornek
  ? (await import("./ornek.js?v=8")).ornekVeri()
  : (await import("./veri.js?v=8")).supabaseVerisi();

const BOS_DURUM = { markalar: [], hesaplar: [], gonderiler: [], plan: [], trendler: [] };
let durum = BOS_DURUM;
let videolar = [];
const suzgec = { platform: "", markaId: "", arama: "", sirala: "yayin_tarihi", yon: "azalan" };
let gosterilen = SAYFA;

// ------------------------------------------------------------ yardımcılar
/** Metin çocuklar her zaman yazı olarak eklenir; HTML olarak yorumlanmaz. */
function el(etiket, ozellikler = {}, ...cocuklar) {
  const oge = document.createElement(etiket);
  for (const [ad, deger] of Object.entries(ozellikler ?? {})) {
    if (deger === null || deger === undefined || deger === false) continue;
    if (ad.startsWith("on")) oge.addEventListener(ad.slice(2), deger);
    else if (ad === "class") oge.className = deger;
    else if (ad === "value") oge.value = deger;
    else oge.setAttribute(ad, deger === true ? "" : deger);
  }
  oge.append(...cocuklar.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return oge;
}

function secim(ozellikler, secenekler, secili) {
  const kutu = el("select", ozellikler, secenekler.map(([deger, yazi]) => el("option", { value: deger }, yazi)));
  kutu.value = secili ?? "";
  return kutu;
}
const alan = (yazi, kontrol, sinif = "") => el("label", { class: `alan ${sinif}` }, yazi, kontrol);
const markaSecenekleri = (bos) => [["", bos], ...durum.markalar.map((m) => [m.id, m.ad])];
const platformSirasi = (hesaplar) => {
  const sira = Object.keys(PLATFORMLAR);
  return [...hesaplar].sort((a, b) => sira.indexOf(a.platform) - sira.indexOf(b.platform));
};
const hesapAdi = (h) => h.kullanici_adi || h.gorunen_ad || "Adsız hesap";
const markaBul = (id) => durum.markalar.find((m) => m.id === id);
/** Hesabın markası; markası yoksa kendi adı. */
const kimin = (h) => markaBul(h.marka_id)?.ad ?? (h.gorunen_ad || hesapAdi(h));

/** Platform simgesi. Yazı verilmezse platformun adı yalnızca ekran okuyucuya söylenir. */
function platformEl(p, yazi = null) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const yol = document.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  yol.setAttribute("d", SIMGELER[p] ?? "");
  yol.setAttribute("fill-rule", "evenodd");
  svg.append(yol);
  const ad = PLATFORMLAR[p] ?? p;
  return el("span", { class: `platform ${p}`, title: ad }, svg, el("span", { class: yazi ? "ad" : "gizli" }, yazi ?? ad));
}

/** Yuvarlak logo: resimler sırayla denenir, hiçbiri açılmazsa adın baş harfi kalır. */
function logoEl(hesaplar, ad) {
  const kutu = el("span", { class: "logo", "aria-hidden": "true" });
  const harf = () => ad.replace(/^@/, "").slice(0, 1).toLocaleUpperCase("tr-TR");
  kutu.append(resimEl(hesaplar.map((h) => h.avatar_url), harf, { loading: null }));
  return kutu;
}
const markaLogosu = (marka) => logoEl(logoAdaylari(marka, durum.hesaplar), marka.ad);

function sayiEl(n, sinif = "") {
  const tam = n === null || n === undefined ? "Bu sayı alınamadı" : Number(n).toLocaleString("tr-TR");
  return el("span", { class: `sayi ${sinif}`, title: tam }, kisaSayi(n));
}
function artisEl(n, sinif = "") {
  const yon = n > 0 ? "arti" : n < 0 ? "eksi" : "";
  return el("span", { class: `sayi ${yon} ${sinif}`, title: "Bugünkü değişim" }, artisYazi(n));
}
function disBaglanti(adres, yazi, sinif, ek = {}) {
  const guvenli = guvenliBaglanti(adres);
  return guvenli
    ? el("a", { href: guvenli, target: "_blank", rel: "noopener noreferrer", class: sinif, ...ek }, yazi)
    : null;
}
const tarihYaz = (iso, secenek = { day: "numeric", month: "short", year: "numeric" }) =>
  iso ? new Date(iso).toLocaleDateString("tr-TR", secenek) : "Tarih yok";
const sureYazisi = (iso) => `${gecenSure(iso)} güncellendi`;
const bugun = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

let bildirimSayaci;
function bildir(mesaj, kalici = false) {
  clearTimeout(bildirimSayaci);
  const kapat = () => $("bildirim").replaceChildren();
  $("bildirim").replaceChildren(el("div", { class: "mesaj" }, mesaj, el("button", { type: "button", onclick: kapat }, "Kapat")));
  if (!kalici) bildirimSayaci = setTimeout(kapat, 6000);
}

/** İş sürerken düğmeyi kilitler, hatayı bildirir. Başarılıysa true döner. */
async function calistir(dugme, surerken, is) {
  const eski = dugme?.textContent;
  if (dugme) { dugme.disabled = true; if (surerken) dugme.textContent = surerken; }
  try {
    await is();
    return true;
  } catch (hata) {
    bildir(hata?.message || "Beklenmeyen bir sorun oldu.", true);
    return false;
  } finally {
    if (dugme) { dugme.disabled = false; if (surerken) dugme.textContent = eski; }
  }
}

function pencereAc(baslik, ...cocuklar) {
  pencere.replaceChildren(el("div", { class: "form" }, el("h2", { id: "pencere-baslik" }, baslik), ...cocuklar));
  pencere.showModal();
}

function onayla(baslik, aciklama, dugmeYazisi) {
  return new Promise((coz) => {
    let sonuc = false;
    pencereAc(baslik, el("p", {}, aciklama), el("div", { class: "eylemler" },
      el("button", { type: "button", onclick: () => pencere.close() }, "Vazgeç"),
      el("button", { type: "button", class: "tehlike", onclick: () => { sonuc = true; pencere.close(); } }, dugmeYazisi)));
    // Önceki pencerenin gecikmeli "close" olayı bu pencere açıkken gelebilir; onu sayma.
    const kapaninca = () => {
      if (pencere.open) return;
      pencere.removeEventListener("close", kapaninca);
      coz(sonuc);
    };
    pencere.addEventListener("close", kapaninca);
  });
}

// ------------------------------------------------------------ genel
let sonToplam = null;

function genelEkrani() {
  if (!durum.hesaplar.length) return [hesapYok()];
  // Markası olmayan hesap kendi adı ve resmiyle ayrı raf olur.
  const raflar = [
    ...durum.markalar.map((marka) => ({
      ad: marka.ad, logo: markaLogosu(marka), hesaplar: durum.hesaplar.filter((h) => h.marka_id === marka.id), suz: { markaId: marka.id },
    })),
    ...durum.hesaplar.filter((h) => !h.marka_id).map((h) => ({
      ad: h.gorunen_ad || hesapAdi(h), logo: logoEl([h], hesapAdi(h)), hesaplar: [h], suz: { arama: h.kullanici_adi ?? "" },
    })),
  ].filter((r) => r.hesaplar.length)
    .sort((a, b) => (toplam(b.hesaplar, "toplam_izlenme") ?? 0) - (toplam(a.hesaplar, "toplam_izlenme") ?? 0));
  const yukselen = videoSuz(videolar.filter((v) => v.izlenme_artis > 0), { sirala: "izlenme_artis" }).slice(0, RAF_BOYU);

  return [
    toplamSatiri(),
    dikkatEl(),
    haftaEl(),
    el("div", { class: "raflar" },
      yukselen.length
        ? el("section", { class: "ikili" },
          el("div", {}, el("h2", {}, "Bugün yükselenler"), el("p", { class: "raf-toplam" }, "Bugün en çok izlenme alan videolar")),
          el("ul", { class: "serit" }, yukselen.map((v) => el("li", {}, kareEl(v, artisEl(v.izlenme_artis))))))
        : null,
      raflar.map(rafEl)),
  ];
}

function toplamSatiri() {
  const izlenme = toplam(durum.hesaplar, "toplam_izlenme") ?? 0;
  const sayi = el("span", { class: "sayi" }, izlenme.toLocaleString("tr-TR"));
  sayYukari(sayi, sonToplam, izlenme);
  sonToplam = izlenme;
  const parca = (ad, sayi, artis) => el("li", {}, sayiEl(sayi), ` ${ad} `, artis ? artisEl(artis) : null);
  // Platformun bildirdiği gönderi sayısı eksik kalabiliyor (TikTok); listede olan daha çoksa o sayılır.
  const gonderi = toplam(durum.hesaplar.map((h) => ({
    n: Math.max(h.gonderi_sayisi ?? 0, durum.gonderiler.filter((g) => g.hesap_id === h.id).length),
  })), "n");
  const artis = toplam(durum.hesaplar, "izlenme_artis");
  return el("section", { class: "toplam", "aria-label": "Bütün hesapların toplamı" },
    el("p", { class: "toplam-ana" }, sayi, " izlenme"),
    el("ul", {}, artis === null ? null : el("li", {}, artisEl(artis), " bugün"),
      parca("beğeni", toplam(durum.hesaplar, "toplam_begeni"), toplam(durum.hesaplar, "begeni_artis")),
      parca("takipçi", toplam(durum.hesaplar, "takipci"), toplam(durum.hesaplar, "takipci_artis")),
      parca("video", videolar.length), parca("gönderi", gonderi)),
    artis === null ? el("p", { class: "kucuk" }, "Bugünkü artış dünkü sayılarla karşılaştırılır, o yüzden yarın başlar.") : null);
}

/** Gönderiler ekranını yalnızca bu hesabın gönderileriyle açar. */
function gonderilereGit(h) {
  Object.assign(suzgec, { platform: h.platform, markaId: h.marka_id ?? "", arama: h.marka_id ? "" : h.kullanici_adi ?? "", sirala: "yayin_tarihi", yon: "azalan" });
  gosterilen = SAYFA;
  location.hash = "gonderiler";
}

/** Hesapta neye bakılacağını adım adım söyler; varsa kanıtını altında gösterir. */
function kontrolPenceresi(baslik, aciklama, adimlar, hesap, ...kanit) {
  pencereAc(baslik, el("p", {}, aciklama),
    el("h3", {}, "Şunları kontrol et"), el("ol", { class: "adimlar" }, adimlar.map((a) => el("li", {}, a))), ...kanit,
    el("div", { class: "eylemler" },
      el("button", { type: "button", onclick: () => { pencere.close(); gonderilereGit(hesap); } }, "Gönderilerine bak"),
      el("button", { type: "button", class: "ana", onclick: () => pencere.close() }, "Kapat")));
}

/** Göze çarpanlar düz cümleyle, yanında ne yapılacağı. */
function dikkatEl() {
  const satir = (gorsel, baslik, aciklama, onclick, oneri = null) => el("li", {}, el("button", { type: "button", class: "madde", onclick },
    gorsel, el("span", {}, el("strong", {}, baslik), el("span", { class: "kucuk" }, aciklama),
      oneri ? el("span", { class: "oneri" }, el("b", {}, "Öneri: "), oneri.kisa) : null)));
  const hesapLogosu = (h) => (markaBul(h.marka_id) ? markaLogosu(markaBul(h.marka_id)) : logoEl([h], hesapAdi(h)));
  const satirlar = dikkatListesi(durum.hesaplar, videolar).map((m) => {
    const oneri = oneriBul(m);
    if (m.tur === "baglanti") {
      return satir(hesapLogosu(m.hesap), `${kimin(m.hesap)} ${PLATFORMDA[m.hesap.platform]} güncellenemiyor`, m.hesap.hata_mesaji, () => { location.hash = "hesaplar"; });
    }
    if (m.tur === "izlenmeyen") {
      const kac = m.sayi === m.toplam ? `${m.toplam} videonun hiçbiri` : `${m.toplam} videodan ${m.sayi} tanesi`;
      const sonBos = tarihYaz(m.sonBos, { day: "numeric", month: "long" });
      const baslik = `${kimin(m.hesap)} ${PLATFORMDA[m.hesap.platform]} ${m.duzeldi ? "toparladı" : "izlenmiyor"}`;
      const aciklama = `Son iki haftadaki ${kac} 2 izlenmeyi geçmedi${m.duzeldi
        ? `; hepsi ${sonBos} ve öncesinden. Sonrakiler izleniyor.` : ". Hesap kısıtlanmış olabilir."}`;
      return satir(hesapLogosu(m.hesap), baslik, aciklama,
        () => (oneri ? kontrolPenceresi(baslik, aciklama, oneri.adimlar, m.hesap) : gonderilereGit(m.hesap)), oneri);
    }
    if (m.tur === "geride") {
      const [burada, orada] = [m.hesap, m.diger].map((h) => PLATFORMDA[h.platform]);
      const baslik = `${kimin(m.hesap)} ${burada} geride kalıyor`;
      const aciklama = `Aynı ${m.liste.length} video ${orada} genelde ${m.digeri.toLocaleString("tr-TR")}, ${burada} ${m.normal.toLocaleString("tr-TR")} izlendi. Sorun konuda değil, hesapta ya da videonun oraya uyarlanışında olabilir.`;
      return satir(hesapLogosu(m.hesap), baslik, aciklama,
        () => kontrolPenceresi(baslik, aciklama, oneri.adimlar, m.hesap, el("h3", {}, "Karşılaştırılan videolar"),
          el("ul", { class: "yan-yana-sayilar" }, m.liste.map((o) => el("li", {}, el("span", {}, kisaAd(o.video.baslik) || "Başlıksız video"),
            [[m.diger, o.digeri], [m.hesap, o.kendi]].map(([h, n]) => el("span", { class: "platform-sayi" }, platformEl(h.platform), sayiEl(n))))))),
        oneri);
    }
    if (m.tur === "tarz") {
      const ad = m.tarz === "emoji" ? `${m.emoji} işaretli videolar` : m.tarz === "taraf" ? "taraf seçtiren videolar" : "soru soran videolar";
      const yer = PLATFORMDA[m.hesap.platform];
      return satir(kapakEl(m.liste[0].video, "kapak"), `${kimin(m.hesap)}: ${ad} ${yer} tutuyor`,
        `Son 30 günde böyle ${m.liste.length} video genelde ${m.normal.toLocaleString("tr-TR")} izlendi, diğerleri ${m.digeri.toLocaleString("tr-TR")}.`,
        () => pencereAc(`${kimin(m.hesap)} ${PLATFORMLAR[m.hesap.platform]}: ${ad}`, siralamaEl(m.liste),
          el("div", { class: "eylemler" }, el("button", { type: "button", class: "ana", onclick: () => pencere.close() }, "Kapat"))), oneri);
    }
    const sonuclar = m.sonuclar.map((s) => `${PLATFORMDA[s.hesap.platform]} ${s.izlenme.toLocaleString("tr-TR")} izlendi, ${
      s.normal < 10 ? `bu hesapta normali ${s.normal}` : `normalinin ${s.kat} katı`}.`);
    return satir(kapakEl(m.video, "kapak"), `“${kisaAd(m.video.baslik) || "Başlıksız video"}” tuttu`,
      `${kimin(m.sonuclar[0].hesap)}: ${sonuclar.join(" ")}`,
      () => videoPenceresi(m.video), oneri);
  });
  return satirlar.length
    ? el("section", { class: "ikili" },
      el("div", {}, el("h2", {}, "Dikkat"), el("p", { class: "raf-toplam" }, "Son iki haftada göze çarpanlar")),
      el("ul", { class: "maddeler" }, satirlar))
    : null;
}

/** Son 7 günün en çok izlenenleri, platform platform yan yana. */
function haftaEl() {
  const platformlar = haftaninEnCoklari(durum.hesaplar, videolar);
  if (!platformlar.some((p) => p.liste.length)) return null;
  return el("section", { class: "ikili" },
    el("div", {}, el("h2", {}, "Haftanın en çok izlenenleri"), el("p", { class: "raf-toplam" }, "Son 7 günde yayınlanan videolar")),
    el("div", { class: "hafta" }, platformlar.map((p) => el("section", {},
      el("div", { class: "hafta-baslik" }, el("h3", {}, platformEl(p.platform, PLATFORMLAR[p.platform])),
        p.sayi ? el("span", { class: "kucuk" }, `${p.sayi} video, `, sayiEl(p.izlenme), " izlenme") : null),
      p.liste.length ? siralamaEl(p.liste)
        : el("p", { class: "kucuk" }, p.sayi ? "Bu hafta izlenen video yok." : "Bu hafta video yok.")))));
}

/** Tek platformdaki gönderiler, izlenme sırasıyla. Tıklayınca videonun bütün platformları açılır. */
function siralamaEl(liste) {
  return el("ol", { class: "siralama" }, liste.map(({ g, video }) => el("li", {},
    el("button", { type: "button", class: "madde", onclick: () => { pencere.close(); videoPenceresi(videolar.find((v) => v.id === video.id) ?? video); } },
      kapakEl(video, "kapak"),
      el("span", {}, el("strong", {}, video.baslik || "Başlıksız video"),
        el("span", { class: "kucuk" }, markaBul(g.marka_id)?.ad ?? g.kullanici_adi ?? "Adsız hesap")),
      sayiEl(g.izlenme)))));
}

/** Yenilemeden sonra toplam değiştiyse eski sayıdan yenisine sayar: neyin değiştiği görünür. */
function sayYukari(oge, eski, yeni) {
  if (eski === null || eski === yeni || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const basla = performance.now();
  const adim = (an) => {
    const oran = Math.min(1, Math.max(0, (an - basla) / 900));
    oge.textContent = Math.round(eski + (yeni - eski) * (1 - (1 - oran) ** 3)).toLocaleString("tr-TR");
    if (oran < 1) requestAnimationFrame(adim);
  };
  requestAnimationFrame(adim);
}

function rafEl({ ad, logo, hesaplar, suz }) {
  const kimlikler = new Set(hesaplar.map((h) => h.id));
  const sonlar = videoSuz(videolar.filter((v) => v.gonderiler.some((g) => kimlikler.has(g.hesap_id))));
  const artis = toplam(hesaplar, "izlenme_artis");
  const hesapEl = (h) => {
    const icerigi = [platformEl(h.platform), el("span", { class: "ad" }, hesapAdi(h)), sayiEl(h.toplam_izlenme),
      h.izlenme_artis ? artisEl(h.izlenme_artis, "artis") : null];
    return el("li", {},
      disBaglanti(h.profil_url, icerigi, "hesap", { title: `${PLATFORMLAR[h.platform]} sitesinde aç` }) ?? el("span", { class: "hesap" }, icerigi),
      h.hata_mesaji ? el("p", { class: "sorun" }, h.hata_mesaji) : null);
  };
  return el("section", { class: "ikili" },
    el("div", { class: "kimlik" }, logo,
      el("div", {}, el("h2", {}, ad),
        el("p", { class: "raf-toplam" }, sayiEl(toplam(hesaplar, "toplam_izlenme")), " izlenme ", artis ? artisEl(artis) : null)),
      el("ul", { class: "raf-hesaplar" }, platformSirasi(hesaplar).map(hesapEl))),
    sonlar.length
      ? el("ul", { class: "serit" }, sonlar.slice(0, RAF_BOYU).map((v) => el("li", {}, kareEl(v, sayiEl(v.izlenme)))),
        sonlar.length > RAF_BOYU
          ? el("li", {}, el("button", { type: "button", class: "kare hepsi", onclick: () => {
            Object.assign(suzgec, { platform: "", markaId: "", arama: "" }, suz);
            gosterilen = SAYFA;
            location.hash = "gonderiler";
          } }, `${sonlar.length} videonun hepsi`))
          : null)
      : el("p", { class: "kucuk" }, "Bu hesapta henüz gönderi yok."));
}

/** Videonun kapağı, üstünde bütün platformların toplamı. Tıklayınca platformlar yan yana açılır. */
function kareEl(v, sayi) {
  const yazi = v.baslik || "Başlıksız video";
  const yatay = v.gonderiler.length === 1 && v.gonderiler[0].platform === "youtube" && v.gonderiler[0].tur === "video";
  return el("button", { type: "button", class: `kare${yatay ? " yatay" : ""}`, title: `${yazi}\n${tarihYaz(v.yayin_tarihi)}`, onclick: () => videoPenceresi(v) },
    kapakEl(v, "", () => el("span", { class: "yazi", "aria-hidden": "true" }, yazi)),
    el("span", { class: "gizli" }, yazi),
    el("span", { class: "kare-alt" }, sayi, el("span", { class: "simgeler" }, v.gonderiler.map((g) => platformEl(g.platform)))));
}

/** Dikey kapaklar öne alınır; YouTube'unki yatay geldiği için en sona kalır. */
function kapakEl(video, sinif, bos = () => el("span", { class: sinif })) {
  const adresler = ["instagram", "tiktok", "youtube"].flatMap((p) => video.gonderiler.filter((g) => g.platform === p).map((g) => g.kapak_url));
  return resimEl(adresler, bos, sinif ? { class: sinif } : {});
}

/** Resimler sırayla denenir; hiçbiri açılmazsa `bos` gösterilir. */
function resimEl(adresler, bos, ozellikler = {}) {
  const kalan = adresler.map(guvenliBaglanti).filter(Boolean);
  if (!kalan.length) return bos();
  const resim = el("img", { alt: "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer", ...ozellikler });
  resim.addEventListener("error", () => { if (kalan.length) resim.src = kalan.shift(); else resim.replaceWith(bos()); });
  resim.src = kalan.shift();
  return resim;
}

// ------------------------------------------------------------ video penceresi
/** Aynı videonun platformlardaki sayılarını yan yana gösterir; yanlış eşleşme burada düzeltilir. */
function videoPenceresi(video) {
  const enCok = Math.max(1, ...video.gonderiler.map((g) => g.izlenme ?? 0));
  const kaydet = (dugme, gruplar, mesaj) => calistir(dugme, "Kaydediliyor…", async () => {
    await veri.videoGrupla(gruplar);
    pencere.close();
    await yukle();
    bildir(mesaj);
    const yeni = videolar.find((v) => v.gonderiler.some((g) => g.id === video.gonderiler[0].id));
    if (yeni) videoPenceresi(yeni);
  });
  const satir = (g) => {
    const dolu = el("span", { class: "dolu" });
    dolu.style.width = `${((g.izlenme ?? 0) / enCok) * 100}%`;
    const adi = `${PLATFORMLAR[g.platform]} gönderisi`;
    return el("li", {},
      el("div", { class: "karsi-ust" }, platformEl(g.platform, g.kullanici_adi ?? "Adsız hesap"),
        el("span", { class: "sayi", title: "İzlenme" }, g.izlenme === null ? "–" : g.izlenme.toLocaleString("tr-TR"))),
      el("span", { class: "cubuk", "aria-hidden": "true" }, dolu),
      el("div", { class: "karsi-alt kucuk" },
        el("span", { class: "bilgi" }, el("span", {}, tarihYaz(g.yayin_tarihi, { day: "numeric", month: "short" })),
          [["beğeni", g.begeni], ["yorum", g.yorum], ["paylaşım", g.paylasim]].map(([ad, n]) => (n === null || n === undefined ? null : el("span", {}, sayiEl(n), ` ${ad}`)))),
        video.gonderiler.length > 1
          ? el("button", { type: "button", class: "sade", "aria-label": `${adi} bu videodan değil, ayır`, title: "Bu gönderi aynı video değilse ayır", onclick: (olay) =>
            kaydet(olay.currentTarget, [video.gonderiler.filter((d) => d !== g).map((d) => d.id), [g.id]], "Gönderi ayrıldı.") }, "Ayır")
          : null,
        disBaglanti(g.url, "Aç", "dugme sade", { "aria-label": `${adi} sitesinde aç` })));
  };

  const hesaplari = new Set(video.gonderiler.map((g) => g.hesap_id));
  const eksik = video.marka_id
    ? durum.hesaplar.filter((h) => h.marka_id === video.marka_id && !hesaplari.has(h.id)) : [];
  const uzaklik = (v) => Math.abs(Date.parse(v.yayin_tarihi) - Date.parse(video.yayin_tarihi));
  const adaylar = eksik.length
    ? videolar.filter((v) => v.marka_id === video.marka_id && !v.gonderiler.some((g) => hesaplari.has(g.hesap_id)))
      .sort((a, b) => uzaklik(a) - uzaklik(b)).slice(0, 20) : [];
  const birlestir = () => {
    const kutu = secim({}, adaylar.map((v) => [v.id,
      `${v.gonderiler.map((g) => PLATFORMLAR[g.platform]).join(" ve ")}, ${tarihYaz(v.yayin_tarihi, { day: "numeric", month: "short" })}: ${kisaAd(v.baslik, 40) || "Başlıksız"}`]), adaylar[0].id);
    return el("div", { class: "yan-yana" }, alan("Eşleşmeyen gönderiyi bu videoya ekle", kutu),
      el("button", { type: "button", onclick: (olay) => {
        const aday = adaylar.find((v) => v.id === kutu.value);
        kaydet(olay.currentTarget, [[...video.gonderiler, ...aday.gonderiler].map((g) => g.id)], "Gönderiler birleştirildi.");
      } }, "Birleştir"));
  };
  const marka = markaBul(video.marka_id);
  pencereAc(video.baslik || "Başlıksız video",
    el("div", { class: "marka-satiri" }, marka ? [markaLogosu(marka), marka.ad] : null,
      video.gonderiler.length > 1 ? el("span", { class: "kucuk" }, "toplam ", sayiEl(video.izlenme), " izlenme") : null),
    el("ul", { class: "karsilastir" }, video.gonderiler.map(satir)),
    eksik.length ? el("p", { class: "kucuk" }, `Bu video ${eksik.map((h) => PLATFORMDA[h.platform]).join(" ve ")} yok.`) : null,
    adaylar.length ? birlestir() : null,
    el("div", { class: "eylemler" }, el("button", { type: "button", class: "ana", onclick: () => pencere.close() }, "Kapat")));
  // Odak ilk düğme olan "Ayır"a gitmesin.
  const baslik = $("pencere-baslik");
  baslik.tabIndex = -1;
  baslik.focus();
}

const hesapYok = () => el("div", { class: "kutu bos" },
  el("p", {}, "Henüz hesap yok. İlk kanalını ekleyince sayılar burada görünür."),
  el("a", { href: "#hesaplar", class: "dugme ana" }, "Hesap ekle"));

// ------------------------------------------------------------ gönderiler
function videoTablosu(liste) {
  const hucre = (ad, icerigi, sinif) => el("td", { "data-ad": ad, class: sinif }, icerigi);
  // Tek platform seçiliyken platform sütunları aynı sayıyı tekrarlardı; yerine paylaşım gelir.
  const sutunlar = suzgec.platform ? [] : Object.keys(PLATFORMLAR).filter((p) => durum.hesaplar.some((h) => h.platform === p));
  const platformHucresi = (v, p) => {
    const gonderiler = v.gonderiler.filter((g) => g.platform === p);
    const enCok = v.gonderiler.length > 1 && gonderiler.some((g) => g.izlenme > 0 && g.izlenme === Math.max(...v.gonderiler.map((d) => d.izlenme ?? 0)));
    return hucre(PLATFORMLAR[p], gonderiler.length ? sayiEl(toplam(gonderiler, "izlenme"), enCok ? "en-cok" : "") : el("span", { class: "kucuk" }, "yok"), "platform-hucre");
  };
  // Günlük artış ilk gün hesaplanamaz; o gün boş sütun gösterilmez.
  const artisVar = durum.gonderiler.some((g) => (g.izlenme_artis ?? null) !== null);
  const basliklar = ["Video", "İzlenme", ...sutunlar.map((p) => platformEl(p)), artisVar && "Bugün", "Beğeni", "Yorum", suzgec.platform && "Paylaşım"].filter(Boolean);
  return el("div", { class: "kutu" }, el("table", {},
    el("thead", {}, el("tr", {}, basliklar.map((b) => el("th", { scope: "col" }, b)))),
    el("tbody", {}, liste.map((v) => el("tr", {},
      el("td", {}, el("div", { class: "gonderi" },
        kapakEl(v, "kapak"), el("div", {},
          el("button", { type: "button", class: "baslik", onclick: () => videoPenceresi(videolar.find((d) => d.id === v.id) ?? v) }, v.baslik || "Başlıksız video"),
          el("span", { class: "bilgi kucuk" }, el("span", { class: "simgeler" }, v.gonderiler.map((g) => platformEl(g.platform))),
            el("span", {}, markaBul(v.marka_id)?.ad ?? v.gonderiler[0].kullanici_adi ?? "Adsız hesap"), el("span", {}, tarihYaz(v.yayin_tarihi)))))),
      hucre("İzlenme", sayiEl(v.izlenme)), sutunlar.map((p) => platformHucresi(v, p)),
      artisVar ? hucre("Bugün", artisEl(v.izlenme_artis)) : null,
      hucre("Beğeni", sayiEl(v.begeni)), hucre("Yorum", sayiEl(v.yorum)),
      suzgec.platform ? hucre("Paylaşım", sayiEl(v.paylasim)) : null)))));
}

function gonderilerEkrani() {
  if (!durum.gonderiler.length) return [durum.hesaplar.length ? el("div", { class: "kutu bos" }, "Bağlı hesaplarda henüz gönderi yok.") : hesapYok()];
  const sonuc = el("section", { class: "icerik", "aria-label": "Gönderi listesi" });
  const listele = () => {
    const uyan = videoSuz(videolar, suzgec);
    const gonderiSayisi = uyan.reduce((n, v) => n + v.gonderiler.length, 0);
    sonuc.replaceChildren(
      el("p", { class: "kucuk", role: "status" }, `${uyan.length} video${gonderiSayisi > uyan.length ? `, ${gonderiSayisi} gönderi` : ""}`),
      uyan.length ? videoTablosu(uyan.slice(0, gosterilen)) : el("div", { class: "kutu bos" }, "Bu süzgece uyan video yok."),
      ...(uyan.length > gosterilen
        ? [el("button", { type: "button", class: "orta", onclick: () => { gosterilen += SAYFA; listele(); } }, "Daha fazla göster")] : []));
  };
  const degistir = (ad, deger) => { suzgec[ad] = deger; gosterilen = SAYFA; listele(); };
  const yonYazisi = () => (suzgec.sirala === "yayin_tarihi"
    ? (suzgec.yon === "azalan" ? "Yeniden eskiye" : "Eskiden yeniye")
    : (suzgec.yon === "azalan" ? "Büyükten küçüğe" : "Küçükten büyüğe"));
  const yonDugmesi = el("button", { type: "button", onclick: () => {
    suzgec.yon = suzgec.yon === "azalan" ? "artan" : "azalan";
    yonDugmesi.textContent = yonYazisi();
    listele();
  } }, yonYazisi());
  /** Tek seçimlik düğme takımı: basılı olan süzgecin şu anki değeridir. */
  const secimler = (baslik, ad, sinif, secenekler) => {
    const dugmeler = secenekler.map(([deger, icerigi]) => el("button", {
      type: "button", "aria-pressed": String(suzgec[ad] === deger),
      onclick: (olay) => {
        for (const d of dugmeler) d.setAttribute("aria-pressed", String(d === olay.currentTarget));
        degistir(ad, deger);
      },
    }, icerigi));
    return el("fieldset", { class: `secimler ${sinif}` }, el("legend", {}, baslik), dugmeler);
  };
  listele();
  return [el("div", { class: "ikili" },
    el("div", { class: "yan" },
      el("h2", {}, "Gönderiler"),
      alan("Başlık veya hesap ara", el("input", { type: "search", value: suzgec.arama, oninput: (olay) => degistir("arama", olay.target.value) })),
      durum.markalar.length
        ? secimler("Marka", "markaId", "markalar", [["", "Bütün markalar"], ...durum.markalar.map((m) => [m.id, [markaLogosu(m), el("span", { class: "ad" }, m.ad)]])])
        : null,
      secimler("Platform", "platform", "yatay-secim", [["", "Hepsi"], ...Object.keys(PLATFORMLAR).map((p) => [p, platformEl(p)])]),
      el("div", { class: "yan-yana" },
        alan("Sırala", secim({ onchange: (olay) => { degistir("sirala", olay.target.value); yonDugmesi.textContent = yonYazisi(); } }, Object.entries(SIRALAMALAR), suzgec.sirala)),
        yonDugmesi)),
    sonuc)];
}

// ------------------------------------------------------------ trendler
const BOLGELER = { tr: "Türkiye", dunya: "Dünya" };
const TREND_LISTELERI = [["kisa", "youtube", "YouTube Shorts"], ["video", "youtube", "YouTube video"], ["tiktok", "tiktok", "TikTok"], ["instagram", "instagram", "Instagram Reels"]];
const BUZZLYTICS = "https://www.buzzlytics.io/data/most-viewed/";
const TREND_KAYNAKLARI = {
  "tr kisa": ["YouTube", "https://www.youtube.com/", "Türkçe videolar, reklama benzeyenler hariç"],
  "tr video": ["YouTube", "https://www.youtube.com/", "Türkçe videolar, reklama benzeyenler hariç"],
  "tr tiktok": ["Endless Social Radar", "https://endless.app/radar/tiktok/turkey", "öne çıkanlar akışı, reklama benzeyenler hariç"],
  "dunya kisa": ["YouTube", "https://www.youtube.com/", "reklama benzeyenler hariç"],
  "dunya video": ["YouTube", "https://www.youtube.com/", "reklama benzeyenler hariç"],
  "dunya tiktok": ["Buzzlytics", `${BUZZLYTICS}tiktok`, "takip ettiği hesaplar arasından"],
  "dunya instagram": ["Buzzlytics", `${BUZZLYTICS}instagram`, "takip ettiği hesaplar arasından"],
};
const TREND_BAYAT = 36 * 3_600_000; // günde iki kez yenilenir; bu kadar eskidiyse kaynak yanıt vermiyordur
let trendBolge = "tr";

/** Kendi hesaplarından bağımsız genel bilgi: platformlarda haftanın en çok izlenenleri. */
function trendlerEkrani() {
  const listeler = el("section", { class: "hafta trendler", "aria-label": "Trend listeleri" });
  const listele = () => listeler.replaceChildren(...TREND_LISTELERI.map((l) => trendEl(...l)));
  const dugmeler = Object.entries(BOLGELER).map(([kod, ad]) => el("button", {
    type: "button", "aria-pressed": String(trendBolge === kod), "data-odak": `bolge-${kod}`,
    onclick: (olay) => {
      trendBolge = kod;
      for (const d of dugmeler) d.setAttribute("aria-pressed", String(d === olay.currentTarget));
      listele();
    },
  }, ad));
  listele();
  return [el("div", { class: "ikili" },
    el("div", { class: "yan" }, el("div", {}, el("h2", {}, "Trendler"), el("p", { class: "raf-toplam" }, "Son 7 günde platformlarda en çok izlenenler")),
      el("fieldset", { class: "secimler yatay-secim iki-secim" }, el("legend", {}, "Nerede"), dugmeler),
      el("p", { class: "kucuk" }, "Listeler sabah ve akşam kendiliğinden yenilenir.")),
    listeler)];
}

function trendEl(liste, platform, ad) {
  const kayit = durum.trendler.find((t) => t.bolge === trendBolge && t.liste === liste);
  const kaynak = TREND_KAYNAKLARI[`${trendBolge} ${liste}`];
  const bayat = kayit && Date.now() - Date.parse(kayit.guncellendi) > TREND_BAYAT;
  return el("section", {},
    el("div", { class: "hafta-baslik" }, el("h3", {}, platformEl(platform, ad))),
    kayit?.satirlar.length ? el("ol", { class: "siralama" }, kayit.satirlar.map(trendSatiri))
      : el("p", { class: "kucuk bosluk" }, kaynak ? "Bu liste henüz gelmedi." : "Türkiye'nin Reels listesini ücretsiz ve izinli veren bir kaynak yok. Dünya listesine bakabilirsin."),
    kayit && kaynak ? el("p", { class: "kucuk bosluk" }, "Kaynak: ", disBaglanti(kaynak[1], kaynak[0]), kaynak[2] ? `, ${kaynak[2]}` : null, `, ${gecenSure(kayit.guncellendi)} alındı.`) : null,
    bayat ? el("p", { class: "sorun" }, "Kaynak yanıt vermiyor, gördüğün liste eski.") : null);
}

function trendSatiri(satir, i) {
  const icerigi = [el("span", { class: "sayi sira", "aria-hidden": "true" }, String(i + 1)),
    satir.kapak_url ? resimEl([satir.kapak_url], () => el("span", { class: "kapak" }), { class: "kapak" }) : null,
    el("span", { class: "tanim" }, el("strong", {}, videoAdi(satir.baslik) || "Başlıksız video"),
      el("span", { class: "bilgi kucuk" }, el("span", {}, satir.kanal), satir.yayin_tarihi ? el("span", {}, gecenSure(satir.yayin_tarihi)) : null)),
    sayiEl(satir.izlenme)];
  return el("li", {}, disBaglanti(satir.url, icerigi, "dugme madde") ?? el("span", { class: "dugme madde" }, icerigi));
}

// ------------------------------------------------------------ video planı
function planEkrani() {
  return [
    el("div", { class: "baslik-satiri" }, el("h2", {}, "Video planı"),
      el("button", { type: "button", class: "ana", onclick: () => kartPenceresi() }, "Kart ekle")),
    el("div", { class: "plan" }, Object.entries(DURUMLAR).map(([kod, ad]) => {
      const kartlar = durum.plan.filter((k) => k.durum === kod);
      return el("section", { class: "sutun" }, el("h3", {}, ad, el("span", { class: "kucuk" }, String(kartlar.length))),
        kartlar.length ? kartlar.map(planKarti) : el("p", { class: "kucuk" }, "Kart yok"));
    })),
  ];
}

function planKarti(kart) {
  const marka = durum.markalar.find((m) => m.id === kart.marka_id);
  const gecikti = kart.hedef_tarih && kart.durum !== "yayinlandi" && kart.hedef_tarih < bugun();
  return el("article", { class: "kutu kart" },
    el("div", { class: "kart-ust" }, marka ? markaLogosu(marka) : null,
      el("button", { type: "button", class: "kart-ac", "data-odak": `kart-${kart.id}`, onclick: () => kartPenceresi(kart) }, kart.baslik)),
    el("div", { class: "bilgi kucuk" },
      marka ? el("span", {}, marka.ad) : null,
      (kart.platformlar ?? []).map((p) => platformEl(p)),
      kart.hedef_tarih ? el("span", {}, tarihYaz(`${kart.hedef_tarih}T00:00:00`, { day: "numeric", month: "long" })) : null,
      gecikti ? el("span", { class: "etiket" }, "Gecikti") : null),
    secim({
      "aria-label": `${kart.baslik}: durum`, "data-odak": `durum-${kart.id}`,
      onchange: (olay) => calistir(null, null, async () => {
        const { id, baslik, notlar, marka_id, platformlar, hedef_tarih, sira } = kart;
        try {
          await veri.planKaydet({ id, baslik, notlar, marka_id, platformlar, hedef_tarih, sira, durum: olay.target.value });
        } finally {
          await yukle();
        }
      }),
    }, Object.entries(DURUMLAR), kart.durum));
}

function kartPenceresi(kart = null) {
  const form = el("form", { class: "form", method: "dialog" },
    alan("Başlık", el("input", { name: "baslik", required: true, maxlength: 200, value: kart?.baslik ?? "" })),
    alan("Notlar", el("textarea", { name: "notlar", value: kart?.notlar ?? "" })),
    el("div", { class: "iki" },
      alan("Marka", secim({ name: "marka_id" }, markaSecenekleri("Seçilmedi"), kart?.marka_id)),
      alan("Durum", secim({ name: "durum" }, Object.entries(DURUMLAR), kart?.durum ?? "fikir"))),
    alan("Hedef tarih", el("input", { type: "date", name: "hedef_tarih", value: kart?.hedef_tarih ?? "" })),
    el("fieldset", { class: "siralar" }, el("legend", {}, "Platformlar"), Object.entries(PLATFORMLAR).map(([kod, ad]) =>
      el("label", { class: "secenek" }, el("input", { type: "checkbox", name: "platformlar", value: kod, checked: kart?.platformlar?.includes(kod) }), platformEl(kod, ad)))),
    el("div", { class: "eylemler" },
      kart ? el("button", { type: "button", class: "tehlike sola", onclick: async () => {
        pencere.close();
        if (await onayla("Kart silinsin mi?", `“${kart.baslik}” kalıcı olarak silinir.`, "Sil")) {
          await calistir(null, null, async () => { await veri.planSil(kart.id); await yukle(); bildir("Kart silindi."); });
        }
      } }, "Sil") : null,
      el("button", { type: "button", onclick: () => pencere.close() }, "Vazgeç"),
      el("button", { type: "submit", class: "ana" }, "Kaydet")));
  form.addEventListener("submit", async (olay) => {
    olay.preventDefault();
    const f = new FormData(form);
    const baslik = f.get("baslik").trim();
    if (!baslik) return form.elements.baslik.focus();
    const tamam = await calistir(olay.submitter, "Kaydediliyor…", () => veri.planKaydet({
      ...(kart ? { id: kart.id } : {}), baslik, notlar: f.get("notlar"), marka_id: f.get("marka_id") || null,
      platformlar: f.getAll("platformlar"), durum: f.get("durum"), hedef_tarih: f.get("hedef_tarih") || null,
      sira: kart?.sira ?? Date.now() / 1000,
    }));
    if (!tamam) return;
    pencere.close();
    await calistir(null, null, yukle);
  });
  pencereAc(kart ? "Kartı düzenle" : "Yeni kart", form);
}

// ------------------------------------------------------------ hesaplar
async function izneGit(dugme, platform, markaId) {
  await calistir(dugme, "Açılıyor…", async () => {
    const adres = await veri.izinBaslat(platform, markaId);
    if (!adres.startsWith("#") && !guvenliBaglanti(adres)) throw new Error("İzin adresi geçersiz.");
    location.assign(adres);
  });
}

function hesaplarEkrani() {
  const marka = secim({ name: "marka", "data-taslak": true }, markaSecenekleri("Markasız"), "");
  const youtube = el("form", { class: "yan-yana" },
    alan("YouTube kanalı", el("input", { name: "girdi", "data-taslak": true, required: true, maxlength: 200, placeholder: "@kanaladi veya kanal adresi", autocapitalize: "none" })),
    el("button", { type: "submit", class: "ana" }, "Ekle"));
  youtube.addEventListener("submit", (olay) => {
    olay.preventDefault();
    calistir(olay.submitter, "Ekleniyor…", async () => {
      await veri.youtubeEkle(youtube.elements.girdi.value.trim(), marka.value || null);
      await yukle();
      bildir("YouTube kanalı eklendi.");
    });
  });
  const gruplar = [...durum.markalar, { id: null, ad: "Markasız" }]
    .map((m) => ({ marka: m, hesaplar: durum.hesaplar.filter((h) => (h.marka_id ?? null) === m.id) }))
    .filter((g) => g.marka.id || g.hesaplar.length);
  return [el("div", { class: "ikili" },
    el("section", { class: "yan" }, el("h2", {}, "Hesap ekle"),
      alan("Hangi markaya", marka),
      youtube,
      el("div", { class: "dizi" },
        ["tiktok", "instagram"].map((p) => el("button", { type: "button", onclick: (olay) => izneGit(olay.currentTarget, p, marka.value || null) }, platformEl(p, `${PLATFORMLAR[p]} bağla`)))),
      el("p", { class: "kucuk" }, "TikTok ve Instagram'da kendi sitelerinde giriş yapıp izin verirsin; Instagram için Facebook'un sayfası açılır. Şifren panele gelmez.")),
    el("section", { class: "icerik" },
      el("div", { class: "baslik-satiri" }, el("h2", {}, "Hesaplar"), el("button", { type: "button", onclick: () => markaPenceresi() }, "Marka ekle")),
      gruplar.length ? gruplar.map(markaKutusu) : el("div", { class: "kutu bos" }, "Henüz hesap yok. İlk kanalını ekleyince burada görünür.")))];
}

function markaKutusu({ marka, hesaplar }) {
  return el("article", { class: "kutu marka-kutusu" },
    el("div", { class: "marka-ust" }, marka.id ? markaLogosu(marka) : null, el("h3", {}, marka.ad),
      marka.id ? el("button", { type: "button", class: "sade", "aria-label": `${marka.ad} markasını düzenle`, onclick: () => markaPenceresi(marka) }, "Düzenle") : null),
    hesaplar.length ? platformSirasi(hesaplar).map(hesapSatiri) : el("p", { class: "kucuk" }, "Bu markada hesap yok."));
}

function hesapSatiri(h) {
  const ad = hesapAdi(h);
  return el("div", { class: "yonet" },
    el("div", {},
      platformEl(h.platform, ad),
      h.hata_mesaji ? el("span", { class: "sorun" }, h.hata_mesaji)
        : h.son_guncelleme ? el("span", { class: "kucuk", "data-sure": h.son_guncelleme }, sureYazisi(h.son_guncelleme))
          : el("span", { class: "kucuk" }, "Henüz güncellenmedi")),
    secim({
      "aria-label": `${ad}: marka`, "data-odak": `tasi-${h.id}`,
      onchange: (olay) => calistir(null, null, async () => {
        try { await veri.hesapTasi(h.id, olay.target.value || null); } finally { await yukle(); }
      }),
    }, markaSecenekleri("Markasız"), h.marka_id),
    h.durum === "yeniden_bagla"
      ? el("button", { type: "button", class: "ana", onclick: (olay) => izneGit(olay.currentTarget, h.platform, null) }, "Yeniden bağla") : null,
    disBaglanti(h.profil_url, "Aç", "dugme sade", { "aria-label": `${ad} hesabını aç` }),
    el("button", { type: "button", class: "sade", "aria-label": `${ad} hesabını panelden kaldır`, onclick: async () => {
      if (!(await onayla("Hesap panelden kaldırılsın mı?", `${PLATFORMLAR[h.platform]} hesabı ${ad} ve paneldeki geçmiş sayıları silinir. ${PLATFORMLAR[h.platform]} üzerindeki hesabına dokunulmaz.`, "Kaldır"))) return;
      await calistir(null, null, async () => { await veri.hesapSil(h.id); await yukle(); bildir("Hesap kaldırıldı."); });
    } }, "Kaldır"));
}

function markaPenceresi(marka = null) {
  const adaylar = marka ? logoAdaylari(marka, durum.hesaplar) : [];
  const form = el("form", { class: "form", method: "dialog" },
    alan("Marka adı", el("input", { name: "ad", required: true, maxlength: 60, value: marka?.ad ?? "" })),
    adaylar.length > 1
      ? el("fieldset", { class: "siralar" }, el("legend", {}, "Logo"), adaylar.map((h, i) =>
        el("label", { class: "secenek" }, el("input", { type: "radio", name: "logo", value: h.id, checked: i === 0 }), logoEl([h], hesapAdi(h)), platformEl(h.platform))))
      : el("p", { class: "kucuk" }, "Logo, markaya bağladığın hesabın profil resminden gelir."),
    el("div", { class: "eylemler" },
      marka ? el("button", { type: "button", class: "tehlike sola", onclick: async () => {
        pencere.close();
        if (!(await onayla("Marka silinsin mi?", `“${marka.ad}” silinir. Hesapları ve kartları “Markasız” olarak kalır.`, "Sil"))) return;
        await calistir(null, null, async () => { await veri.markaSil(marka.id); await yukle(); bildir("Marka silindi."); });
      } }, "Sil") : null,
      el("button", { type: "button", onclick: () => pencere.close() }, "Vazgeç"),
      el("button", { type: "submit", class: "ana" }, "Kaydet")));
  form.addEventListener("submit", async (olay) => {
    olay.preventDefault();
    const ad = form.elements.ad.value.trim();
    if (!ad) return form.elements.ad.focus();
    const tamam = await calistir(olay.submitter, "Kaydediliyor…", () =>
      veri.markaKaydet(marka ? { id: marka.id, ad, ...(adaylar.length > 1 ? { logo_hesap_id: form.elements.logo.value } : {}) } : { ad }));
    if (!tamam) return;
    pencere.close();
    await calistir(null, null, yukle);
  });
  pencereAc(marka ? "Markayı düzenle" : "Yeni marka", form);
}

// ------------------------------------------------------------ giriş ve akış
function girisEkrani() {
  $("ust").hidden = true;
  document.title = "Giriş · Sosyal medya paneli";
  const form = el("form", { class: "giris" },
    el("img", { src: "resim/goril.jpg", alt: "", width: 168, height: 168 }), el("h1", {}, "Sosyal medya paneli"),
    alan("E-posta", el("input", { type: "email", name: "eposta", required: true, autocomplete: "username" })),
    alan("Şifre", el("input", { type: "password", name: "sifre", required: true, autocomplete: "current-password" })),
    el("button", { type: "submit", class: "ana" }, "Giriş yap"));
  form.addEventListener("submit", (olay) => {
    olay.preventDefault();
    calistir(olay.submitter, "Giriliyor…", async () => {
      await veri.girisYap(form.elements.eposta.value.trim(), form.elements.sifre.value);
      await panelAc();
    });
  });
  icerik.replaceChildren(form);
}

const EKRANLAR = {
  genel: ["Genel", genelEkrani],
  gonderiler: ["Gönderiler", gonderilerEkrani],
  trendler: ["Trendler", trendlerEkrani],
  plan: ["Video planı", planEkrani],
  hesaplar: ["Hesaplar", hesaplarEkrani],
};
const etkinEkran = () => (Object.hasOwn(EKRANLAR, location.hash.slice(1)) ? location.hash.slice(1) : "genel");

function ciz() {
  const odak = document.activeElement?.dataset?.odak;
  const ekran = etkinEkran();
  const [ad, olustur] = EKRANLAR[ekran];
  document.title = `${ad} · Sosyal medya paneli`;
  for (const a of document.querySelectorAll(".ust nav a")) {
    if (a.hash === `#${ekran}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  tazelikYaz();
  icerik.replaceChildren(...olustur());
  if (odak) icerik.querySelector(`[data-odak="${CSS.escape(odak)}"]`)?.focus();
}

/** Metin verilirse (örneğin yenileme sürerken) süre sayacı onu ezmez. */
function tazelikYaz(metin) {
  const son = metin ? null : sonGuncelleme(durum.hesaplar);
  $("tazelik").textContent = metin ?? (son ? sureYazisi(son) : "");
  if (son) $("tazelik").dataset.sure = son;
  else delete $("tazelik").dataset.sure;
}

let yuklemeSayisi = 0;
async function yukle() {
  yuklemeSayisi++;
  goster(await veri.hepsiniGetir());
}

function goster(yeni) {
  durum = yeni;
  videolar = videolaraAyir(yeni.gonderiler);
  ciz();
}

/** Ekranı kendiliğinden yeniden çizmek yazılanı ya da seçileni silecekse true. */
const mesgul = () => $("ust").hidden || document.hidden || pencere.open || $("yenile").disabled
  || Boolean(document.activeElement?.matches("input, select, textarea"))
  || [...icerik.querySelectorAll("[data-taslak]")].some((k) => k.value);

/** Panel açılınca ve açık durdukça sayılar kendiliğinden tazelenir; eskidiyse platformlardan yeniden okutulur. */
let sonBakis = 0;
let sonOkutma = 0; // platformlar yanıt vermezse her dakika yeniden denenmesin
let bakiliyor = false;
async function yeniVeriyeBak() {
  if (bakiliyor || mesgul() || Date.now() - sonBakis < YENI_VERI_ARASI) return;
  bakiliyor = true;
  sonBakis = Date.now();
  const sira = yuklemeSayisi;
  try {
    let son = await veri.sonGuncelleme();
    if (!son) return;
    if (Date.now() - Math.max(Date.parse(son), sonOkutma) > BAYAT_SAYILIR) {
      sonOkutma = Date.now();
      tazelikYaz("yenileniyor…");
      await veri.yenile();
      son = await veri.sonGuncelleme();
    }
    if (son === sonGuncelleme(durum.hesaplar)) return;
    const yeni = await veri.hepsiniGetir();
    // Bu sırada kullanıcı bir şey yaptıysa ekranı elinden alma; işi bitince yeniden bakılır.
    if (mesgul() || sira !== yuklemeSayisi) sonBakis = 0;
    else goster(yeni);
  } catch { /* Bağlantı yoksa bir sonraki bakışta yeniden denenir. */ } finally {
    bakiliyor = false;
    tazelikYaz();
  }
}

/** "12 dk önce" yazıları ekran yeniden çizilmeden ilerler. */
function saatIsle() {
  for (const oge of document.querySelectorAll("[data-sure]")) {
    const yazi = sureYazisi(oge.dataset.sure);
    if (oge.textContent !== yazi) oge.textContent = yazi;
  }
  yeniVeriyeBak();
}

async function panelAc() {
  $("ust").hidden = false;
  try {
    await yukle();
    yeniVeriyeBak();
  } catch (hata) {
    icerik.replaceChildren(el("div", { class: "kutu bos" }, el("p", {}, hata?.message || "Veriler okunamadı."),
      el("button", { type: "button", onclick: (olay) => calistir(olay.currentTarget, "Deneniyor…", yukle) }, "Yeniden dene")));
  }
}

$("yenile").addEventListener("click", (olay) => calistir(olay.currentTarget, "Yenileniyor…", async () => {
  const { basarili, hatali, atlanan } = await veri.yenile();
  await yukle();
  if (!basarili && !hatali && atlanan) return bildir("Sayılar zaten güncel.");
  bildir([
    `${basarili} hesap güncellendi`,
    hatali ? `${hatali} hesapta sorun var` : "",
    atlanan ? `${atlanan} hesap atlandı` : "",
  ].filter(Boolean).join(", ") + ".", hatali > 0);
}));
$("cikis").addEventListener("click", (olay) => calistir(olay.currentTarget, null, async () => {
  await veri.cikisYap();
  durum = BOS_DURUM;
  girisEkrani();
}));
addEventListener("hashchange", () => {
  if ($("ust").hidden) return;
  ciz();
  scrollTo(0, 0);
  icerik.focus({ preventScroll: true });
});

setInterval(saatIsle, SAAT_ADIMI);
// Arka plandaki sekmede sayaç yavaşlar; sekmeye dönünce hemen düzelir.
document.addEventListener("visibilitychange", saatIsle);

$("ornek").hidden = !ornek;
$("cikis").hidden = ornek;

const baglanti = soru.get("baglanti");
if (baglanti !== null) {
  soru.delete("baglanti");
  history.replaceState(null, "", `${location.pathname}${soru.size ? `?${soru}` : ""}${location.hash}`);
  if (Object.hasOwn(BAGLANTI_MESAJLARI, baglanti)) bildir(BAGLANTI_MESAJLARI[baglanti], baglanti !== "tamam");
}

try {
  if (await veri.oturumVar()) await panelAc();
  else girisEkrani();
} catch (hata) {
  icerik.replaceChildren(el("div", { class: "kutu bos" }, el("p", {}, hata?.message || "Panel açılamadı."),
    el("button", { type: "button", onclick: () => location.reload() }, "Yeniden dene")));
}
