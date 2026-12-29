import { SUPABASE_ADRESI } from "./ayar.js";
import { artisYazi, gecenSure, guvenliBaglanti, kisaSayi, logoAdaylari, sonGuncelleme, suzVeSirala, toplam } from "./hesapla.js?v=3";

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
const YENI_VERI_ARASI = 5 * 60_000;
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
  ? (await import("./ornek.js?v=3")).ornekVeri()
  : (await import("./veri.js?v=3")).supabaseVerisi();

let durum = { markalar: [], hesaplar: [], gonderiler: [], plan: [] };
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
  const adresler = hesaplar.map((h) => guvenliBaglanti(h.avatar_url)).filter(Boolean);
  const dene = () => {
    const adres = adresler.shift();
    if (!adres) return kutu.replaceChildren(ad.replace(/^@/, "").slice(0, 1).toLocaleUpperCase("tr-TR"));
    const resim = el("img", { alt: "", referrerpolicy: "no-referrer", decoding: "async" });
    resim.addEventListener("error", dene, { once: true });
    resim.src = adres;
    kutu.replaceChildren(resim);
  };
  dene();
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
  const yukselen = suzVeSirala(durum.gonderiler.filter((g) => g.izlenme_artis > 0), { sirala: "izlenme_artis", yon: "azalan" }).slice(0, RAF_BOYU);

  return [
    toplamSatiri(),
    el("div", { class: "raflar" },
      yukselen.length
        ? el("section", { class: "ikili" },
          el("div", {}, el("h2", {}, "Bugün yükselenler"), el("p", { class: "raf-toplam" }, "Bugün en çok izlenme alan gönderiler")),
          el("ul", { class: "serit" }, yukselen.map((g) => el("li", {}, kareEl(g, artisEl(g.izlenme_artis))))))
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
      parca("gönderi", gonderi)),
    artis === null ? el("p", { class: "kucuk" }, "Günlük artışlar ikinci günden itibaren burada görünür.") : null);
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
  const sonlar = suzVeSirala(durum.gonderiler.filter((g) => kimlikler.has(g.hesap_id)));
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
      ? el("ul", { class: "serit" }, sonlar.slice(0, RAF_BOYU).map((g) => el("li", {}, kareEl(g, sayiEl(g.izlenme)))),
        sonlar.length > RAF_BOYU
          ? el("li", {}, el("button", { type: "button", class: "kare hepsi", onclick: () => {
            Object.assign(suzgec, { platform: "", markaId: "", arama: "" }, suz);
            gosterilen = SAYFA;
            location.hash = "gonderiler";
          } }, `${sonlar.length} gönderinin hepsi`))
          : null)
      : el("p", { class: "kucuk" }, "Bu hesapta henüz gönderi yok."));
}

/** Videonun kapağı, üstünde tek sayı. Tıklayınca gönderi kendi sitesinde açılır. */
function kareEl(g, sayi) {
  const yazi = g.baslik || "Başlıksız gönderi";
  const sinif = `kare${g.platform === "youtube" && g.tur === "video" ? " yatay" : ""}`;
  const icerigi = [
    resimEl(g.kapak_url, () => el("span", { class: "yazi", "aria-hidden": "true" }, yazi)),
    el("span", { class: "gizli" }, yazi),
    el("span", { class: "kare-alt" }, sayi, platformEl(g.platform)),
  ];
  const ipucu = `${yazi}\n${tarihYaz(g.yayin_tarihi)}`;
  return disBaglanti(g.url, icerigi, sinif, { title: ipucu }) ?? el("span", { class: sinif, title: ipucu }, icerigi);
}

function resimEl(adres, bos, ozellikler = {}) {
  const guvenli = guvenliBaglanti(adres);
  if (!guvenli) return bos();
  const resim = el("img", { alt: "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer", ...ozellikler });
  resim.addEventListener("error", () => resim.replaceWith(bos()), { once: true });
  resim.src = guvenli;
  return resim;
}

const hesapYok = () => el("div", { class: "kutu bos" },
  el("p", {}, "Henüz hesap yok. İlk kanalını ekleyince sayılar burada görünür."),
  el("a", { href: "#hesaplar", class: "dugme ana" }, "Hesap ekle"));

// ------------------------------------------------------------ gönderiler
function gonderiTablosu(gonderiler) {
  const hucre = (ad, icerigi) => el("td", { "data-ad": ad }, icerigi);
  // Günlük artış ilk gün hesaplanamaz; o gün boş sütun gösterilmez.
  const artisVar = durum.gonderiler.some((g) => (g.izlenme_artis ?? null) !== null);
  const basliklar = ["Gönderi", "İzlenme", artisVar && "Bugün", "Beğeni", "Yorum", "Paylaşım"].filter(Boolean);
  return el("div", { class: "kutu" }, el("table", {},
    el("thead", {}, el("tr", {}, basliklar.map((b) => el("th", { scope: "col" }, b)))),
    el("tbody", {}, gonderiler.map((g) => {
      const yazi = g.baslik || "Başlıksız gönderi";
      return el("tr", {},
        el("td", {}, el("div", { class: "gonderi" },
          resimEl(g.kapak_url, () => el("div", { class: "kapak" }), { class: "kapak", width: 52, height: 74 }), el("div", {},
            disBaglanti(g.url, yazi, "baslik") ?? el("span", { class: "baslik" }, yazi),
            el("span", { class: "bilgi kucuk" }, platformEl(g.platform, g.kullanici_adi ?? "Adsız hesap"), el("span", {}, tarihYaz(g.yayin_tarihi)))))),
        hucre("İzlenme", sayiEl(g.izlenme)), artisVar ? hucre("Bugün", artisEl(g.izlenme_artis)) : null,
        hucre("Beğeni", sayiEl(g.begeni)), hucre("Yorum", sayiEl(g.yorum)), hucre("Paylaşım", sayiEl(g.paylasim)));
    }))));
}

function gonderilerEkrani() {
  if (!durum.gonderiler.length) return [durum.hesaplar.length ? el("div", { class: "kutu bos" }, "Bağlı hesaplarda henüz gönderi yok.") : hesapYok()];
  const sonuc = el("section", { class: "icerik", "aria-label": "Gönderi listesi" });
  const listele = () => {
    const uyan = suzVeSirala(durum.gonderiler, suzgec);
    sonuc.replaceChildren(
      el("p", { class: "kucuk", role: "status" }, `${uyan.length} gönderi`),
      uyan.length ? gonderiTablosu(uyan.slice(0, gosterilen)) : el("div", { class: "kutu bos" }, "Bu süzgece uyan gönderi yok."),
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
  const son = sonGuncelleme(durum.hesaplar);
  $("tazelik").textContent = son ? sureYazisi(son) : "";
  if (son) $("tazelik").dataset.sure = son;
  else delete $("tazelik").dataset.sure;
  icerik.replaceChildren(...olustur());
  if (odak) icerik.querySelector(`[data-odak="${CSS.escape(odak)}"]`)?.focus();
}

let yuklemeSayisi = 0;
async function yukle() {
  yuklemeSayisi++;
  durum = await veri.hepsiniGetir();
  ciz();
}

/** Ekranı kendiliğinden yeniden çizmek yazılanı ya da seçileni silecekse true. */
const mesgul = () => $("ust").hidden || document.hidden || pencere.open || $("yenile").disabled
  || Boolean(document.activeElement?.matches("input, select, textarea"))
  || [...icerik.querySelectorAll("[data-taslak]")].some((k) => k.value);

/** Sunucu üç saatte bir kendisi günceller: sayfa açık kaldıysa yeni sayılar da ekrana gelir. */
let sonBakis = Date.now();
async function yeniVeriyeBak() {
  if (mesgul() || Date.now() - sonBakis < YENI_VERI_ARASI) return;
  sonBakis = Date.now();
  const sira = yuklemeSayisi;
  try {
    const son = await veri.sonGuncelleme();
    if (!son || son === sonGuncelleme(durum.hesaplar)) return;
    const yeni = await veri.hepsiniGetir();
    // Bu sırada kullanıcı bir şey yaptıysa onun yüklemesi geçerlidir.
    if (mesgul() || sira !== yuklemeSayisi) return;
    durum = yeni;
    ciz();
  } catch { /* Bağlantı yoksa bir sonraki bakışta yeniden denenir. */ }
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
  } catch (hata) {
    icerik.replaceChildren(el("div", { class: "kutu bos" }, el("p", {}, hata?.message || "Veriler okunamadı."),
      el("button", { type: "button", onclick: (olay) => calistir(olay.currentTarget, "Deneniyor…", yukle) }, "Yeniden dene")));
  }
}

$("yenile").addEventListener("click", (olay) => calistir(olay.currentTarget, "Yenileniyor…", async () => {
  const { basarili, hatali, atlanan } = await veri.yenile();
  await yukle();
  bildir([
    `${basarili} hesap güncellendi`,
    hatali ? `${hatali} hesapta sorun var` : "",
    atlanan ? `${atlanan} hesap atlandı` : "",
  ].filter(Boolean).join(", ") + ".", hatali > 0);
}));
$("cikis").addEventListener("click", (olay) => calistir(olay.currentTarget, null, async () => {
  await veri.cikisYap();
  durum = { markalar: [], hesaplar: [], gonderiler: [], plan: [] };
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
