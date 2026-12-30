// Aynı videonun farklı platformlardaki gönderilerini tek videoda toplar; "Dikkat" cümlelerini çıkarır.
import { suzVeSirala, toplam } from "./hesapla.js?v=8";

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
 * Tutan videonun, markanın hesabı olduğu halde konmadığı platformlar. Uzun YouTube videosu öbürlerine göre değildir.
 * benzer: orada adı aynı üç kelimeyle başlayan bir video var; başka başlıkla konmuş aynı video olabilir.
 */
function eksikPlatformlar(video, videolar, hesaplar) {
  const bas = (v) => kelimeler(v.baslik).slice(0, 3).join(" ");
  if (!video.marka_id || video.gonderiler.some((g) => g.platform === "youtube" && g.tur === "video")) return [];
  return PLATFORM_SIRASI.filter((p) => !video.gonderiler.some((g) => g.platform === p)
    && hesaplar.some((h) => h.marka_id === video.marka_id && h.platform === p))
    .map((platform) => ({ platform, benzer: videolar.some((v) => v !== video && v.marka_id === video.marka_id
      && bas(v) === bas(video) && v.gonderiler.some((g) => g.platform === platform)) }));
}

const TARZ_PENCERESI = 30 * GUN;
const TARZ_EN_AZ_VIDEO = 4;
const TARZ_EN_AZ_IZLENME = 100;
const TARAF = /\bvs\b|\bversus\b|who (will|would) win|who wins|\bpick\b|\bchoose\b|\bwhich\b|\bor\b|\bbet on\b|\bduel\b|hangisi|hangi taraf|yoksa|kim kazan/i;

/**
 * Hesapta öbürlerinden belirgin çok izlenen içerik türü; yoksa null. Türler: taraf seçtiren, soru soran, aynı emojiyle
 * işaretlenen (seri) videolar. Az veriyle konuşmamak için iki yanda da en az dört video, iki kat ortanca ve
 * ikili karşılaştırmaların dörtte üçünde üstünlük aranır. Hiç dağıtılmamış videolar içeriği anlatmaz, sayılmaz.
 */
function tutanTarz(ogeler, simdi) {
  const liste = ogeler.filter(({ g }) => g.izlenme > IZLENMEYEN && simdi - zaman(g) > GUN && simdi - zaman(g) <= TARZ_PENCERESI)
    .map((o) => ({ ...o, ad: videoAdi(o.g.baslik) }));
  const emojiler = new Set(liste.flatMap((o) => o.ad.match(/\p{Extended_Pictographic}/gu) ?? []));
  const turler = [
    { tarz: "taraf", uyar: (ad) => TARAF.test(ad) },
    { tarz: "soru", uyar: (ad) => ad.includes("?") },
    ...[...emojiler].map((emoji) => ({ tarz: "emoji", emoji, uyar: (ad) => ad.includes(emoji) })),
  ];
  let enIyi = null;
  for (const { uyar, ...tur } of turler) {
    const olan = liste.filter((o) => uyar(o.ad));
    const kalan = liste.filter((o) => !uyar(o.ad));
    if (olan.length < TARZ_EN_AZ_VIDEO || kalan.length < TARZ_EN_AZ_VIDEO) continue;
    const [normal, digeri] = [olan, kalan].map((l) => Math.round(ortanca(l.map(({ g }) => g.izlenme))));
    const ustun = olan.reduce((n, a) => n + kalan.filter((b) => a.g.izlenme > b.g.izlenme).length, 0) / (olan.length * kalan.length);
    if (normal < TARZ_EN_AZ_IZLENME || normal < 2 * digeri || ustun < 0.75 || (enIyi && enIyi.ustun >= ustun)) continue;
    olan.sort((a, b) => b.g.izlenme - a.g.izlenme);
    enIyi = { ...tur, ustun, normal, digeri, kalan: kalan.length, liste: olan.map(({ g, v }) => ({ g, video: v })) };
  }
  return enIyi;
}

const GERIDE_KAT = 5;
const GERIDE_EN_AZ_VIDEO = 4;

/**
 * Aynı videoları markanın başka hesabında en az beş kat izlenen hesabın karşılaştırması; yoksa null. Video aynı olduğu
 * için fark konudan gelmez. Hiç dağıtılmamış videolar burada sayılmaz, onları "izlenmeyen" maddesi söyler.
 */
function geriKalma(hesap, hesaplar, videolar, simdi) {
  const oturan = (g) => simdi - zaman(g) > GUN && simdi - zaman(g) <= TARZ_PENCERESI;
  let enBuyuk = null;
  for (const diger of hesaplar) {
    if (!hesap.marka_id || diger.marka_id !== hesap.marka_id || diger.platform === hesap.platform) continue;
    const liste = videolar.flatMap((video) => {
      const [a, b] = [hesap, diger].map((h) => video.gonderiler.find((g) => g.hesap_id === h.id && oturan(g)));
      return a?.izlenme > IZLENMEYEN && Number.isFinite(b?.izlenme) ? [{ video, kendi: a.izlenme, digeri: b.izlenme }] : [];
    });
    if (liste.length < GERIDE_EN_AZ_VIDEO) continue;
    const [normal, digeri] = ["kendi", "digeri"].map((ad) => Math.round(ortanca(liste.map((o) => o[ad]))));
    const geride = liste.filter((o) => o.digeri > o.kendi).length / liste.length;
    if (digeri < TUTTU_EN_AZ || digeri < GERIDE_KAT * normal || geride < 0.75) continue;
    if (enBuyuk && enBuyuk.digeri / enBuyuk.normal >= digeri / normal) continue;
    enBuyuk = { diger, normal, digeri, liste: liste.sort((a, b) => b.digeri - a.digeri) };
  }
  return enBuyuk;
}

/**
 * Her hesabı kendi normaliyle, bir de markanın öbür hesaplarıyla karşılaştırır. Beş şeyi söyler: bağlantısı bozulan
 * hesap, videoları izlenmeyen hesap, aynı videolarda geride kalan hesap, normalinin en az dört katı izlenen video
 * (hesap başına bir tane), öbürlerinden çok izlenen içerik türü. Aynı video birden çok hesapta tuttuysa tek maddede toplanır.
 */
export function dikkatListesi(hesaplar, videolar, simdi = Date.now()) {
  const gonderiler = videolar.flatMap((v) => v.gonderiler.map((g) => ({ g, v })));
  const baglanti = [], izlenmeyen = [], geride = [], tarzlar = [], tutan = new Map();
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

    // Hiç izlenmiyorsa ilk iş odur; fark ancak videolar dağıtılınca anlam taşır.
    const fark = izlenmeyen.some((m) => m.hesap === hesap && !m.duzeldi) ? null : geriKalma(hesap, hesaplar, videolar, simdi);
    if (fark) geride.push({ tur: "geride", hesap, ...fark });

    const tarz = tutanTarz(hepsi, simdi);
    if (tarz) tarzlar.push({ tur: "tarz", hesap, ...tarz });

    if (hepsi.length < 5 || !yeni.length) continue;
    const enCok = yeni.reduce((a, b) => (b.g.izlenme > a.g.izlenme ? b : a));
    const normal = ortanca(hepsi.filter((o) => o !== enCok).map(({ g }) => g.izlenme));
    const kat = enCok.g.izlenme / Math.max(normal, 1);
    if (enCok.g.izlenme >= TUTTU_EN_AZ && kat >= TUTTU_KAT) {
      const madde = tutan.get(enCok.v.id) ?? { tur: "tutan", video: enCok.v, sonuclar: [], eksik: eksikPlatformlar(enCok.v, videolar, hesaplar) };
      madde.sonuclar.push({ hesap, izlenme: enCok.g.izlenme, normal: Math.round(normal), kat: Math.round(kat) });
      tutan.set(enCok.v.id, madde);
    }
  }
  izlenmeyen.sort((a, b) => a.duzeldi - b.duzeldi);
  for (const madde of tutan.values()) madde.sonuclar.sort((a, b) => b.izlenme - a.izlenme);
  tarzlar.sort((a, b) => b.normal - a.normal);
  return [...baglanti, ...izlenmeyen, ...geride,
    ...[...tutan.values()].sort((a, b) => b.sonuclar[0].izlenme - a.sonuclar[0].izlenme), ...tarzlar];
}

/** Son 7 günde yayınlananlar, platform platform en çok izlenenden aza. Hesabı olmayan platform listede yer almaz. */
export function haftaninEnCoklari(hesaplar, videolar, simdi = Date.now(), adet = 5) {
  return PLATFORM_SIRASI.filter((p) => hesaplar.some((h) => h.platform === p)).map((platform) => {
    const hafta = videolar.flatMap((video) => video.gonderiler
      .filter((g) => g.platform === platform && zaman(g) <= simdi && simdi - zaman(g) <= 7 * GUN).map((g) => ({ g, video })));
    return {
      platform, sayi: hafta.length, izlenme: toplam(hafta.map(({ g }) => g), "izlenme"),
      liste: hafta.filter(({ g }) => g.izlenme > 0).sort((a, b) => b.g.izlenme - a.g.izlenme).slice(0, adet),
    };
  });
}
