import { SUPABASE_ADRESI } from "./ayar.js";
import { artisYazi, gecenSure, guvenliBaglanti, kisaSayi, suzVeSirala, toplam } from "./hesapla.js";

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

const $ = (kimlik) => document.getElementById(kimlik);
const icerik = $("icerik");
const pencere = $("pencere");

const soru = new URLSearchParams(location.search);
const ornek = soru.has("demo") || !SUPABASE_ADRESI;
const veri = ornek
  ? (await import("./ornek.js")).ornekVeri()
  : (await import("./veri.js")).supabaseVerisi();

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
const markaAdi = (id) => durum.markalar.find((m) => m.id === id)?.ad ?? null;
const hesapAdi = (h) => h.kullanici_adi || h.gorunen_ad || "Adsız hesap";
const platformEl = (p) => el("span", { class: `platform ${p}` }, PLATFORMLAR[p] ?? p);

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
function genelEkrani() {
  if (!durum.hesaplar.length) return [hesapYok()];
  const kutu = (ad, sayiAlani, artisAlani) => {
    const artis = artisAlani ? toplam(durum.hesaplar, artisAlani) : null;
    return el("div", {}, el("dt", {}, ad), el("dd", { class: "buyuk" }, sayiEl(toplam(durum.hesaplar, sayiAlani))),
      el("dd", { class: "alt" }, artis === null ? "" : [artisEl(artis), " bugün"]));
  };
  const gruplar = [...durum.markalar, { id: null, ad: "Markasız" }]
    .map((marka) => ({ marka, hesaplar: durum.hesaplar.filter((h) => (h.marka_id ?? null) === marka.id) }))
    .filter((g) => g.hesaplar.length);
  const yukselen = suzVeSirala(durum.gonderiler.filter((g) => g.izlenme_artis > 0), { sirala: "izlenme_artis", yon: "azalan" }).slice(0, 5);

  return [
    el("dl", { class: "ozet kutu" },
      kutu("Toplam izlenme", "toplam_izlenme", "izlenme_artis"),
      kutu("Beğeni", "toplam_begeni", "begeni_artis"),
      kutu("Takipçi", "takipci", "takipci_artis"),
      kutu("Gönderi", "gonderi_sayisi")),
    el("section", { class: "bolum" }, el("h2", {}, "Markalar"), gruplar.map(markaKutusu)),
    el("section", { class: "bolum" }, el("h2", {}, "Bugün en çok izlenenler"),
      yukselen.length
        ? gonderiTablosu(yukselen)
        : el("div", { class: "kutu bos" }, "Bugünkü artış ikinci günden itibaren görünür.")),
  ];
}

function markaKutusu({ marka, hesaplar }) {
  const baslik = el("div", { class: "marka-baslik" }, el("h3", {}, marka.ad), el("span", {}, sayiEl(toplam(hesaplar, "toplam_izlenme")), " izlenme"));
  if (marka.renk) baslik.style.setProperty("--marka", marka.renk);
  const sira = Object.keys(PLATFORMLAR);
  return el("div", { class: "kutu" }, baslik,
    [...hesaplar].sort((a, b) => sira.indexOf(a.platform) - sira.indexOf(b.platform)).map((h) =>
      el("div", { class: "hesap" },
        platformEl(h.platform),
        el("span", { class: "ad" }, hesapAdi(h)),
        sayiEl(h.toplam_izlenme),
        artisEl(h.izlenme_artis),
        el("span", { class: "sayi takipci kucuk" }, sayiEl(h.takipci), " takipçi"),
        disBaglanti(h.profil_url, "Aç", "dugme sade ac", { "aria-label": `${hesapAdi(h)} hesabını ${PLATFORMLAR[h.platform]} sitesinde aç` }) ?? el("span"),
        h.hata_mesaji ? el("p", { class: "sorun" }, h.hata_mesaji) : null)));
}

const hesapYok = () => el("div", { class: "kutu bos" },
  el("p", {}, "Henüz hesap yok. İlk kanalını ekleyince sayılar burada görünür."),
  el("a", { href: "#hesaplar", class: "dugme ana" }, "Hesap ekle"));

// ------------------------------------------------------------ gönderiler
function gonderiTablosu(gonderiler) {
  const hucre = (ad, icerigi) => el("td", { "data-ad": ad }, icerigi);
  return el("div", { class: "kutu" }, el("table", {},
    el("thead", {}, el("tr", {}, ["Gönderi", "İzlenme", "Bugün", "Beğeni", "Yorum", "Paylaşım"].map((b) => el("th", { scope: "col" }, b)))),
    el("tbody", {}, gonderiler.map((g) => {
      const yazi = g.baslik || "Başlıksız gönderi";
      return el("tr", {},
        el("td", {}, el("div", { class: "gonderi" }, kapakEl(g.kapak_url), el("div", {},
          disBaglanti(g.url, yazi, "baslik") ?? el("span", { class: "baslik" }, yazi),
          el("span", { class: "kucuk" }, platformEl(g.platform), ` · ${g.kullanici_adi ?? "Adsız hesap"} · ${tarihYaz(g.yayin_tarihi)}`)))),
        hucre("İzlenme", sayiEl(g.izlenme)), hucre("Bugün", artisEl(g.izlenme_artis)),
        hucre("Beğeni", sayiEl(g.begeni)), hucre("Yorum", sayiEl(g.yorum)), hucre("Paylaşım", sayiEl(g.paylasim)));
    }))));
}

function kapakEl(adres) {
  const bos = () => el("div", { class: "kapak" });
  const guvenli = guvenliBaglanti(adres);
  if (!guvenli) return bos();
  const resim = el("img", { class: "kapak", src: guvenli, alt: "", loading: "lazy", referrerpolicy: "no-referrer", width: 56, height: 56 });
  resim.addEventListener("error", () => resim.replaceWith(bos()), { once: true });
  return resim;
}

function gonderilerEkrani() {
  if (!durum.gonderiler.length) return [durum.hesaplar.length ? el("div", { class: "kutu bos" }, "Bağlı hesaplarda henüz gönderi yok.") : hesapYok()];
  const sonuc = el("section", { class: "bolum" });
  const listele = () => {
    const uyan = suzVeSirala(durum.gonderiler, suzgec);
    sonuc.replaceChildren(
      el("p", { class: "kucuk", role: "status" }, `${uyan.length} gönderi`),
      uyan.length ? gonderiTablosu(uyan.slice(0, gosterilen)) : el("div", { class: "kutu bos" }, "Bu süzgece uyan gönderi yok."),
      ...(uyan.length > gosterilen
        ? [el("button", { type: "button", class: "orta", onclick: () => { gosterilen += SAYFA; listele(); } }, "Daha fazla göster")] : []));
  };
  const degistir = (ad) => (olay) => { suzgec[ad] = olay.target.value; gosterilen = SAYFA; listele(); };
  const yonYazisi = () => (suzgec.sirala === "yayin_tarihi"
    ? (suzgec.yon === "azalan" ? "Yeniden eskiye" : "Eskiden yeniye")
    : (suzgec.yon === "azalan" ? "Büyükten küçüğe" : "Küçükten büyüğe"));
  const yonDugmesi = el("button", { type: "button", onclick: () => {
    suzgec.yon = suzgec.yon === "azalan" ? "artan" : "azalan";
    yonDugmesi.textContent = yonYazisi();
    listele();
  } }, yonYazisi());
  listele();
  return [
    el("h2", {}, "Gönderiler"),
    el("div", { class: "suzgec" },
      alan("Ara", el("input", { type: "search", value: suzgec.arama, placeholder: "Başlık veya hesap", oninput: degistir("arama") }), "genis"),
      alan("Platform", secim({ onchange: degistir("platform") }, [["", "Hepsi"], ...Object.entries(PLATFORMLAR)], suzgec.platform)),
      alan("Marka", secim({ onchange: degistir("markaId") }, markaSecenekleri("Hepsi"), suzgec.markaId)),
      alan("Sırala", secim({ onchange: (olay) => { degistir("sirala")(olay); yonDugmesi.textContent = yonYazisi(); } }, Object.entries(SIRALAMALAR), suzgec.sirala)),
      yonDugmesi),
    sonuc,
  ];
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
  const gecikti = kart.hedef_tarih && kart.durum !== "yayinlandi" && kart.hedef_tarih < bugun();
  return el("article", { class: "kutu kart" },
    el("button", { type: "button", class: "kart-ac", "data-odak": `kart-${kart.id}`, onclick: () => kartPenceresi(kart) }, kart.baslik),
    el("div", { class: "kart-bilgi kucuk" },
      markaAdi(kart.marka_id) ? el("span", {}, markaAdi(kart.marka_id)) : null,
      (kart.platformlar ?? []).map(platformEl)),
    kart.hedef_tarih
      ? el("div", { class: "kucuk" }, tarihYaz(`${kart.hedef_tarih}T00:00:00`, { day: "numeric", month: "long" }), " ", gecikti ? el("span", { class: "etiket" }, "Gecikti") : null)
      : null,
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
    el("fieldset", {}, el("legend", {}, "Platformlar"), Object.entries(PLATFORMLAR).map(([kod, ad]) =>
      el("label", { class: "secenek" }, el("input", { type: "checkbox", name: "platformlar", value: kod, checked: kart?.platformlar?.includes(kod) }), ad))),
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
  const marka = secim({ name: "marka" }, markaSecenekleri("Markasız"), "");
  const youtube = el("form", { class: "satir" },
    alan("YouTube kanalı", el("input", { name: "girdi", required: true, maxlength: 200, placeholder: "@kanaladi veya kanal adresi", autocapitalize: "none" }), "genis"),
    el("button", { type: "submit", class: "ana" }, "Ekle"));
  youtube.addEventListener("submit", (olay) => {
    olay.preventDefault();
    calistir(olay.submitter, "Ekleniyor…", async () => {
      await veri.youtubeEkle(youtube.elements.girdi.value.trim(), marka.value || null);
      await yukle();
      bildir("YouTube kanalı eklendi.");
    });
  });
  return [
    el("section", { class: "bolum" }, el("h2", {}, "Hesap ekle"),
      el("div", { class: "kutu ekle" },
        el("div", { class: "satir" }, alan("Hangi markaya", marka, "genis")),
        youtube,
        el("div", { class: "satir" },
          ["tiktok", "instagram"].map((p) => el("button", { type: "button", onclick: (olay) => izneGit(olay.currentTarget, p, marka.value || null) }, `${PLATFORMLAR[p]} bağla`))),
        el("p", { class: "kucuk" }, "TikTok ve Instagram'da kendi sitelerinde giriş yapıp izin verirsin; Instagram için Facebook'un sayfası açılır. Şifren panele gelmez."))),
    el("section", { class: "bolum" }, el("h2", {}, "Hesaplar"),
      durum.hesaplar.length ? el("div", { class: "kutu" }, durum.hesaplar.map(hesapSatiri)) : el("div", { class: "kutu bos" }, "Henüz hesap yok.")),
    markalarBolumu(),
  ];
}

function hesapSatiri(h) {
  const ad = hesapAdi(h);
  return el("div", { class: "yonet" },
    el("div", { class: "kimlik" },
      el("span", { class: "ad-satiri" }, platformEl(h.platform), el("strong", { class: "ad" }, ad)),
      el("span", { class: "kucuk" }, h.hata_mesaji || `${gecenSure(h.son_guncelleme) === "hiç" ? "Henüz güncellenmedi" : `${gecenSure(h.son_guncelleme)} güncellendi`}`)),
    secim({
      "aria-label": `${ad}: marka`, "data-odak": `tasi-${h.id}`,
      onchange: (olay) => calistir(null, null, async () => {
        try { await veri.hesapTasi(h.id, olay.target.value || null); } finally { await yukle(); }
      }),
    }, markaSecenekleri("Markasız"), h.marka_id),
    h.durum === "yeniden_bagla"
      ? el("button", { type: "button", class: "ana", onclick: (olay) => izneGit(olay.currentTarget, h.platform, null) }, "Yeniden bağla") : null,
    disBaglanti(h.profil_url, "Aç", "dugme", { "aria-label": `${ad} hesabını aç` }),
    el("button", { type: "button", class: "tehlike", "aria-label": `${ad} hesabını panelden kaldır`, onclick: async () => {
      if (!(await onayla("Hesap panelden kaldırılsın mı?", `${PLATFORMLAR[h.platform]} hesabı ${ad} ve paneldeki geçmiş sayıları silinir. ${PLATFORMLAR[h.platform]} üzerindeki hesabına dokunulmaz.`, "Kaldır"))) return;
      await calistir(null, null, async () => { await veri.hesapSil(h.id); await yukle(); bildir("Hesap kaldırıldı."); });
    } }, "Kaldır"));
}

function markalarBolumu() {
  const satir = (m) => {
    const renk = el("span", { class: "renk" });
    renk.style.background = m.renk;
    return el("div", { class: "yonet" }, renk, el("strong", { class: "kimlik" }, m.ad),
      el("button", { type: "button", "aria-label": `${m.ad} markasını düzenle`, onclick: () => markaPenceresi(m) }, "Düzenle"),
      el("button", { type: "button", class: "tehlike", "aria-label": `${m.ad} markasını sil`, onclick: async () => {
        if (!(await onayla("Marka silinsin mi?", `“${m.ad}” silinir. Hesapları ve kartları “Markasız” olarak kalır.`, "Sil"))) return;
        await calistir(null, null, async () => { await veri.markaSil(m.id); await yukle(); bildir("Marka silindi."); });
      } }, "Sil"));
  };
  return el("section", { class: "bolum" },
    el("div", { class: "baslik-satiri" }, el("h2", {}, "Markalar"), el("button", { type: "button", onclick: () => markaPenceresi() }, "Marka ekle")),
    durum.markalar.length ? el("div", { class: "kutu" }, durum.markalar.map(satir)) : el("div", { class: "kutu bos" }, "Hesaplarını gruplamak için marka ekle. Örneğin her kanal için bir marka."));
}

function markaPenceresi(marka = null) {
  const form = el("form", { class: "form", method: "dialog" },
    alan("Marka adı", el("input", { name: "ad", required: true, maxlength: 60, value: marka?.ad ?? "" })),
    alan("Renk", el("input", { type: "color", name: "renk", value: marka?.renk ?? "#5b6ee1" })),
    el("div", { class: "eylemler" },
      el("button", { type: "button", onclick: () => pencere.close() }, "Vazgeç"),
      el("button", { type: "submit", class: "ana" }, "Kaydet")));
  form.addEventListener("submit", async (olay) => {
    olay.preventDefault();
    const ad = form.elements.ad.value.trim();
    if (!ad) return form.elements.ad.focus();
    const tamam = await calistir(olay.submitter, "Kaydediliyor…", () =>
      veri.markaKaydet({ ...(marka ? { id: marka.id } : {}), ad, renk: form.elements.renk.value }));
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
  const form = el("form", { class: "kutu giris" }, el("h1", {}, "Sosyal medya paneli"),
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
  const son = durum.hesaplar.map((h) => h.son_guncelleme).filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
  $("tazelik").textContent = son ? `${gecenSure(son)} güncellendi` : "";
  icerik.replaceChildren(...olustur());
  if (odak) icerik.querySelector(`[data-odak="${CSS.escape(odak)}"]`)?.focus();
}

async function yukle() {
  durum = await veri.hepsiniGetir();
  ciz();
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
