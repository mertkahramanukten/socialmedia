export function kisaSayi(n) {
  if (n === null || n === undefined) return "–";
  const sayi = Number(n);
  if (!Number.isFinite(sayi)) return "–";
  const negatif = sayi < 0 ? "-" : "";
  const mutlak = Math.abs(sayi);
  if (mutlak < 1000) return negatif + String(Math.round(mutlak));

  let bolen = 1000;
  let ek = "B";
  if (mutlak >= 1e9) {
    bolen = 1e9;
    ek = "Mr";
  } else if (mutlak >= 1e6) {
    bolen = 1e6;
    ek = "Mn";
  }

  const yuvarlak = Math.round((mutlak / bolen) * 10) / 10;
  if (yuvarlak >= 1000 && bolen === 1000) {
    const milyon = Math.round((mutlak / 1e6) * 10) / 10;
    if (milyon >= 1000) {
      return negatif + String(Math.round((mutlak / 1e9) * 10) / 10).replace(".", ",") + " Mr";
    }
    return negatif + String(milyon).replace(".", ",") + " Mn";
  }

  let metin = String(yuvarlak).replace(".", ",");
  if (metin.endsWith(",0")) metin = metin.slice(0, -2);
  return negatif + metin + " " + ek;
}

export function artisYazi(n) {
  if (n === null || n === undefined) return "";
  const sayi = Number(n);
  if (!Number.isFinite(sayi)) return "";
  if (sayi === 0) return "0";
  if (sayi > 0) return "+" + kisaSayi(sayi);
  return kisaSayi(sayi);
}

export function toplam(satirlar, alan) {
  if (!Array.isArray(satirlar)) return null;
  let toplamDeger = 0;
  let bulundu = false;
  for (const satir of satirlar) {
    if (!satir) continue;
    const ham = satir[alan];
    if (ham === null || ham === undefined) continue;
    const sayi = Number(ham);
    if (!Number.isFinite(sayi)) continue;
    toplamDeger += sayi;
    bulundu = true;
  }
  return bulundu ? toplamDeger : null;
}

function turkceKucuk(metin) {
  return String(metin ?? "")
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLowerCase();
}

function bosMu(deger) {
  return deger === null || deger === undefined || deger === "";
}

export function suzVeSirala(gonderiler, secenekler = {}) {
  const { platform, markaId, arama, sirala = "yayin_tarihi", yon = "azalan" } = secenekler || {};
  const kopya = Array.isArray(gonderiler) ? [...gonderiler] : [];

  const aranan = arama ? turkceKucuk(arama).trim() : "";
  const sirali = kopya.filter((gonderi) => {
    if (!gonderi) return false;
    if (platform && gonderi.platform !== platform) return false;
    if (markaId && gonderi.marka_id !== markaId) return false;
    if (aranan) {
      const metin = turkceKucuk(`${gonderi.baslik ?? ""} ${gonderi.kullanici_adi ?? ""}`);
      if (!metin.includes(aranan)) return false;
    }
    return true;
  });

  const yonKatsayisi = yon === "artan" ? 1 : -1;
  sirali.sort((a, b) => {
    const aDeger = a[sirala];
    const bDeger = b[sirala];
    const aBos = bosMu(aDeger);
    const bBos = bosMu(bDeger);
    if (aBos && bBos) return 0;
    if (aBos) return 1;
    if (bBos) return -1;

    let karsilastirma;
    if (typeof aDeger === "number" && typeof bDeger === "number") {
      karsilastirma = aDeger - bDeger;
    } else if (sirala === "yayin_tarihi") {
      const aZaman = Date.parse(aDeger);
      const bZaman = Date.parse(bDeger);
      if (Number.isFinite(aZaman) && Number.isFinite(bZaman)) {
        karsilastirma = aZaman - bZaman;
      } else {
        karsilastirma = String(aDeger).localeCompare(String(bDeger), "tr");
      }
    } else if (!Number.isNaN(Number(aDeger)) && !Number.isNaN(Number(bDeger))) {
      karsilastirma = Number(aDeger) - Number(bDeger);
    } else {
      karsilastirma = String(aDeger).localeCompare(String(bDeger), "tr");
    }
    return karsilastirma * yonKatsayisi;
  });

  return sirali;
}

export function gecenSure(iso, simdi) {
  if (iso === null || iso === undefined) return "hiç";
  const zaman = Date.parse(iso);
  if (!Number.isFinite(zaman)) return "hiç";

  const simdiZamani = simdi === undefined || simdi === null
    ? Date.now()
    : simdi instanceof Date
      ? simdi.getTime()
      : Date.parse(simdi);
  if (!Number.isFinite(simdiZamani)) return "hiç";

  const fark = Math.max(0, simdiZamani - zaman);
  const saniye = Math.floor(fark / 1000);
  if (saniye < 60) return "az önce";
  const dakika = Math.floor(saniye / 60);
  if (dakika < 60) return `${dakika} dk önce`;
  const saat = Math.floor(dakika / 60);
  if (saat < 24) return `${saat} sa önce`;
  const gun = Math.floor(saat / 24);
  return `${gun} gün önce`;
}

/** Hesapların en yeni güncelleme zamanı; hiç güncellenen yoksa null. */
export function sonGuncelleme(hesaplar) {
  return hesaplar.map((h) => h.son_guncelleme).filter(Boolean)
    .sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1) ?? null;
}

export function guvenliBaglanti(url) {
  if (typeof url !== "string" || url.trim() === "") return null;
  try {
    const adres = new URL(url);
    return adres.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

const LOGO_SIRASI = ["youtube", "instagram", "tiktok"];

/** Markanın logosu olabilecek hesaplar, tercih sırasıyla. İlk resim açılmazsa sıradaki denenir. */
export function logoAdaylari(marka, hesaplar) {
  const oncelik = (h) => (h.id === marka.logo_hesap_id ? -1 : LOGO_SIRASI.indexOf(h.platform));
  return hesaplar
    .filter((h) => h.marka_id === marka.id && guvenliBaglanti(h.avatar_url))
    .sort((a, b) => oncelik(a) - oncelik(b));
}
