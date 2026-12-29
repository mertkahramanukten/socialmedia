// Aynı videonun farklı platformlardaki gönderilerini tek videoda toplar; "Dikkat" cümlelerini çıkarır.
import { suzVeSirala, toplam } from "./hesapla.js?v=5";

const SAAT = 3_600_000;
const GUN = 24 * SAAT;
const PLATFORM_SIRASI = ["youtube", "tiktok", "instagram"];
const SAYILAR = ["izlenme", "izlenme_artis", "begeni", "yorum", "paylasim"];

const ilkSatir = (baslik) => (baslik ?? "").split("\n").map((s) => s.trim()).find(Boolean) ?? "";
const zaman = (g) => Date.parse(g.yayin_tarihi) || 0;

/** Karşılaştırma için: etiketler, noktalama ve büyük-küçük harf farkı atılır. */
function kelimeler(metin) {
  return metin.replace(/[#@]\S+/g, " ").toLowerCase().replace(/i̇|ı/g, "i").match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** Gönderi metninden okunur bir ad: ilk satır, etiketler ve "| Seri 002" gibi ekler olmadan. */
export function videoAdi(baslik) {
  const temiz = (s) => s.replace(/#\S+/g, " ").replace(/\s+/g, " ").trim();
  const satir = ilkSatir(baslik);
  return temiz(satir.split(" | ")[0]) || temiz(satir) || satir;
}

/** Adı cümle sonunda, o da uzunsa kelime sonunda keser. */
export function kisaAd(ad, sinir = 60) {
  const cumle = ad.match(/^.{12,}?[.?!…]+(?=\s|$)/u)?.[0] ?? ad;
  if (cumle.length <= sinir) return cumle.replace(/[.…]+$/u, "");
  return `${cumle.slice(0, sinir).replace(/\s+\S*$/u, "")}…`;
}

function ayniBaslik(a, b) {
  const kisa = Math.min(a.ad.length, b.ad.length);
  if (kisa < 2 || (kisa < 4 && Math.abs(a.zaman - b.zaman) > GUN)) return false;
  for (let i = 0; i < kisa; i++) if (a.ad[i] !== b.ad[i]) return false;
  return true;
}

function ortakCumle(a, b) {
  for (const parca of a.parcalar) if (b.parcalar.has(parca)) return true;
  return false;
}

/**
 * Eşleşme yalnızca metne bakar; aynı saatte atılmış olmak yetmez, çünkü o saatte başka platforma
 * başka video atılabiliyor. Önce aynı başlık (30 gün), sonra ortak dört kelime (12 saat) aranır.
 * `grup` elle yapılan seçimdir: aynı grup hep birlikte, farklı gruplar hep ayrı durur.
 */
export function videolaraAyir(gonderiler) {
  const ogeler = gonderiler.map((g) => {
    const metin = kelimeler(g.baslik ?? "");
    return {
      g, zaman: zaman(g), ad: kelimeler(videoAdi(g.baslik)),
      parcalar: new Set(metin.slice(3).map((_, i) => metin.slice(i, i + 4).join(" "))),
    };
  });
  const kume = new Map(ogeler.map((o) => [o, { grup: o.g.grup ?? null, ogeler: [o] }]));
  const birlestir = (a, b) => {
    const [x, y] = [kume.get(a), kume.get(b)];
    if (x === y || a.g.marka_id !== b.g.marka_id || (x.grup && y.grup && x.grup !== y.grup)) return;
    if (x.ogeler.some((p) => y.ogeler.some((q) => p.g.hesap_id === q.g.hesap_id))) return;
    x.grup ??= y.grup;
    x.ogeler.push(...y.ogeler);
    for (const o of y.ogeler) kume.set(o, x);
  };

  const elle = new Map();
  for (const o of ogeler) {
    if (!o.g.grup) continue;
    if (elle.has(o.g.grup)) birlestir(elle.get(o.g.grup), o);
    else elle.set(o.g.grup, o);
  }

  const markalar = Map.groupBy(ogeler.filter((o) => o.g.marka_id), (o) => o.g.marka_id);
  const adaylar = [];
  for (const liste of markalar.values()) {
    liste.sort((a, b) => a.zaman - b.zaman);
    for (let i = 0; i < liste.length; i++) {
      for (let j = i + 1; j < liste.length && liste[j].zaman - liste[i].zaman <= 30 * GUN; j++) {
        const [a, b] = [liste[i], liste[j]];
        if (a.g.platform === b.g.platform) continue;
        const ara = b.zaman - a.zaman;
        if (ayniBaslik(a, b)) adaylar.push({ a, b, ara, guc: 0 });
        else if (ara <= 12 * SAAT && ortakCumle(a, b)) adaylar.push({ a, b, ara, guc: 1 });
      }
    }
  }
  adaylar.sort((x, y) => x.guc - y.guc || x.ara - y.ara);
  for (const { a, b } of adaylar) birlestir(a, b);

  return [...new Set(kume.values())].map((k) => videoYap(k.ogeler.map((o) => o.g)));
}

function videoYap(gonderiler) {
  const sirali = [...gonderiler].sort((a, b) => PLATFORM_SIRASI.indexOf(a.platform) - PLATFORM_SIRASI.indexOf(b.platform));
  const son = sirali.reduce((a, b) => (zaman(b) > zaman(a) ? b : a));
  const adli = ["youtube", "instagram", "tiktok"].map((p) => sirali.find((g) => g.platform === p && videoAdi(g.baslik))).find(Boolean);
  return {
    id: sirali.map((g) => g.id).sort()[0],
    marka_id: son.marka_id,
    baslik: videoAdi(adli?.baslik),
    yayin_tarihi: son.yayin_tarihi,
    gonderiler: sirali,
    ...Object.fromEntries(SAYILAR.map((ad) => [ad, toplam(sirali, ad)])),
  };
}

/** Platform seçiliyse sayılar yalnızca o platformdan hesaplanır. */
export function videoSuz(videolar, { platform, markaId, arama, sirala, yon } = {}) {
  const uyan = videolar.flatMap((v) => {
    if (arama && !suzVeSirala(v.gonderiler, { arama }).length) return [];
    if (markaId && v.marka_id !== markaId) return [];
    if (!platform) return [v];
    const kalan = v.gonderiler.filter((g) => g.platform === platform);
    return kalan.length ? [{ ...videoYap(kalan), id: v.id, baslik: v.baslik }] : [];
  });
  return suzVeSirala(uyan, { sirala, yon });
}

// ------------------------------------------------------------ dikkat
const PENCERE = 14 * GUN;
const TUTTU_KAT = 4;
const TUTTU_EN_AZ = 500;
const IZLENMEYEN = 2;

function ortanca(sayilar) {
  const s = [...sayilar].sort((a, b) => a - b);
  const orta = Math.floor(s.length / 2);
  return s.length % 2 ? s[orta] : (s[orta - 1] + s[orta]) / 2;
}

/**
 * Her hesabı kendi normaliyle karşılaştırır. Üç şeyi söyler: bağlantısı bozulan hesap,
 * videoları izlenmeyen hesap, normalinin en az dört katı izlenen video (hesap başına bir tane).
 * Aynı video birden çok hesapta tuttuysa tek maddede toplanır.
 */
export function dikkatListesi(hesaplar, videolar, simdi = Date.now()) {
  const gonderiler = videolar.flatMap((v) => v.gonderiler.map((g) => ({ g, v })));
  const baglanti = [], izlenmeyen = [], tutan = new Map();
  for (const hesap of hesaplar) {
    if (hesap.hata_mesaji) baglanti.push({ tur: "baglanti", hesap });
    const hepsi = gonderiler.filter(({ g }) => g.hesap_id === hesap.id && g.izlenme !== null && g.izlenme !== undefined);
    const yeni = hepsi.filter(({ g }) => simdi - zaman(g) <= PENCERE);

    // Yeni atılan videonun sayısı geç gelir: ilk gün "izlenmiyor" denmez.
    const oturan = yeni.filter(({ g }) => simdi - zaman(g) > GUN);
    const bos = oturan.filter(({ g }) => g.izlenme <= IZLENMEYEN);
    if (oturan.length >= 3 && bos.length * 2 >= oturan.length) {
      const sonBos = Math.max(...bos.map(({ g }) => zaman(g)));
      const duzeldi = oturan.filter(({ g }) => zaman(g) > sonBos).length >= 3;
      izlenmeyen.push({ tur: "izlenmeyen", hesap, sayi: bos.length, toplam: oturan.length, duzeldi, sonBos: new Date(sonBos).toISOString() });
    }

    if (hepsi.length < 5 || !yeni.length) continue;
    const enCok = yeni.reduce((a, b) => (b.g.izlenme > a.g.izlenme ? b : a));
    const normal = ortanca(hepsi.filter((o) => o !== enCok).map(({ g }) => g.izlenme));
    const kat = enCok.g.izlenme / Math.max(normal, 1);
    if (enCok.g.izlenme >= TUTTU_EN_AZ && kat >= TUTTU_KAT) {
      const madde = tutan.get(enCok.v.id) ?? { tur: "tutan", video: enCok.v, sonuclar: [] };
      madde.sonuclar.push({ hesap, izlenme: enCok.g.izlenme, normal: Math.round(normal), kat: Math.round(kat) });
      tutan.set(enCok.v.id, madde);
    }
  }
  izlenmeyen.sort((a, b) => a.duzeldi - b.duzeldi);
  for (const madde of tutan.values()) madde.sonuclar.sort((a, b) => b.izlenme - a.izlenme);
  return [...baglanti, ...izlenmeyen, ...[...tutan.values()].sort((a, b) => b.sonuclar[0].izlenme - a.sonuclar[0].izlenme)];
}
