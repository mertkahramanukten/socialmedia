import { SUPABASE_ADRESI, SUPABASE_ANAHTARI } from "./ayar.js";

const SUPABASE_KUTUPHANESI = "https://esm.sh/@supabase/supabase-js@2.121.0";
const SAYFA_BOYUTU = 1000;

let istemciSozu = null;

function istemciAl() {
  if (!istemciSozu) {
    istemciSozu = (async () => {
      if (!SUPABASE_ADRESI || !SUPABASE_ANAHTARI) {
        throw new Error("Supabase ayarları eksik.");
      }
      let modul;
      try {
        modul = await import(SUPABASE_KUTUPHANESI);
      } catch {
        throw new Error("Sunucu bağlantısı kurulamadı.");
      }
      const istemciOlustur = modul.createClient ?? modul.default?.createClient;
      if (typeof istemciOlustur !== "function") {
        throw new Error("Supabase istemcisi yüklenemedi.");
      }
      return istemciOlustur(SUPABASE_ADRESI, SUPABASE_ANAHTARI);
    })().catch((hata) => {
      istemciSozu = null;
      throw hata;
    });
  }
  return istemciSozu;
}

async function dbCagri(is, hataMesaji) {
  let yanit;
  try {
    yanit = await is();
  } catch {
    throw new Error(hataMesaji);
  }
  if (yanit && yanit.error) throw new Error(hataMesaji);
  return yanit;
}

async function tumSatirlar(istemci, tablo, hataMesaji, siparisVer) {
  const hepsi = [];
  for (let baslangic = 0; ; baslangic += SAYFA_BOYUTU) {
    let yanit;
    try {
      let sorgu = istemci.from(tablo).select("*");
      sorgu = siparisVer(sorgu);
      yanit = await sorgu.range(baslangic, baslangic + SAYFA_BOYUTU - 1);
    } catch {
      throw new Error(hataMesaji);
    }
    const { data, error } = yanit || {};
    if (error) throw new Error(hataMesaji);
    const parca = Array.isArray(data) ? data : [];
    hepsi.push(...parca);
    if (parca.length < SAYFA_BOYUTU) break;
  }
  return hepsi;
}

async function islevCagir(istemci, ad, secenekler, hataMesaji) {
  let yanit;
  try {
    yanit = secenekler === undefined
      ? await istemci.functions.invoke(ad)
      : await istemci.functions.invoke(ad, secenekler);
  } catch {
    throw new Error(hataMesaji);
  }
  const { data, error } = yanit || {};
  if (error) {
    let mesaj = hataMesaji;
    try {
      const govde = error.context && typeof error.context.json === "function"
        ? await error.context.json()
        : null;
      if (govde && typeof govde.hata === "string" && govde.hata.trim() !== "") {
        mesaj = govde.hata;
      }
    } catch {
      mesaj = hataMesaji;
    }
    throw new Error(mesaj);
  }
  if (data && typeof data.hata === "string" && data.hata.trim() !== "") {
    throw new Error(data.hata);
  }
  return data;
}

export function supabaseVerisi() {
  if (SUPABASE_ADRESI && SUPABASE_ANAHTARI) {
    istemciAl().catch(() => {});
  }

  return {
    async oturumVar() {
      const istemci = await istemciAl();
      const yanit = await dbCagri(() => istemci.auth.getSession(), "Oturum denetlenemedi.");
      const { data } = yanit || {};
      return Boolean(data && data.session);
    },

    async girisYap(eposta, sifre) {
      const istemci = await istemciAl();
      await dbCagri(
        () => istemci.auth.signInWithPassword({ email: eposta, password: sifre }),
        "Giriş yapılamadı. E-postanı ve şifreni kontrol et.",
      );
    },

    async cikisYap() {
      const istemci = await istemciAl();
      await dbCagri(() => istemci.auth.signOut({ scope: "local" }), "Çıkış yapılamadı.");
    },

    async hepsiniGetir() {
      const istemci = await istemciAl();
      const [markalar, hesaplar, gonderiler, plan, trendler] = await Promise.all([
        tumSatirlar(istemci, "markalar", "Markalar okunamadı.", (q) =>
          q.order("sira", { ascending: true }).order("id", { ascending: true }),
        ),
        tumSatirlar(istemci, "hesap_listesi", "Hesaplar okunamadı.", (q) =>
          q.order("id", { ascending: true }),
        ),
        tumSatirlar(istemci, "gonderi_listesi", "Gönderiler okunamadı.", (q) =>
          q.order("yayin_tarihi", { ascending: false }).order("id", { ascending: true }),
        ),
        tumSatirlar(istemci, "video_plani", "Plan okunamadı.", (q) =>
          q.order("sira", { ascending: true }).order("id", { ascending: true }),
        ),
        // Genel bilgi listesi okunamazsa panelin geri kalanı yine açılır.
        tumSatirlar(istemci, "trend_listeleri", "Trendler okunamadı.", (q) =>
          q.order("bolge", { ascending: true }).order("liste", { ascending: true }),
        ).catch(() => []),
      ]);
      return { markalar, hesaplar, gonderiler, plan, trendler };
    },

    /** Sunucudaki en yeni güncelleme zamanı: yeni sayı gelip gelmediğini az veriyle anlatır. */
    async sonGuncelleme() {
      const istemci = await istemciAl();
      const { data } = await dbCagri(
        () => istemci.from("hesap_listesi").select("son_guncelleme")
          .not("son_guncelleme", "is", null).order("son_guncelleme", { ascending: false }).limit(1),
        "Güncelleme zamanı okunamadı.",
      );
      return data?.[0]?.son_guncelleme ?? null;
    },

    async yenile() {
      const istemci = await istemciAl();
      const veri = await islevCagir(istemci, "yenile", undefined, "Yenileme başarısız oldu.");
      return {
        basarili: Number.isFinite(Number(veri?.basarili)) ? Number(veri.basarili) : 0,
        hatali: Number.isFinite(Number(veri?.hatali)) ? Number(veri.hatali) : 0,
        atlanan: Number.isFinite(Number(veri?.atlanan)) ? Number(veri.atlanan) : 0,
      };
    },

    async markaKaydet({ id, ad, logo_hesap_id } = {}) {
      const istemci = await istemciAl();
      if (id) {
        const kayit = {};
        if (ad !== undefined) kayit.ad = ad;
        if (logo_hesap_id !== undefined) kayit.logo_hesap_id = logo_hesap_id;
        await dbCagri(
          () => istemci.from("markalar").update(kayit).eq("id", id),
          "Marka güncellenemedi.",
        );
        return;
      }
      await dbCagri(
        () => istemci.from("markalar").insert({ ad }),
        "Marka kaydedilemedi.",
      );
    },

    async markaSil(id) {
      const istemci = await istemciAl();
      await dbCagri(
        () => istemci.from("markalar").delete().eq("id", id),
        "Marka silinemedi.",
      );
    },

    async hesapTasi(hesapId, markaId) {
      const istemci = await istemciAl();
      await dbCagri(
        () => istemci.from("hesaplar").update({ marka_id: markaId ?? null }).eq("id", hesapId),
        "Hesap taşınamadı.",
      );
    },

    async hesapSil(hesapId) {
      const istemci = await istemciAl();
      await dbCagri(
        () => istemci.from("hesaplar").delete().eq("id", hesapId),
        "Hesap silinemedi.",
      );
    },

    async youtubeEkle(girdi, markaId) {
      const istemci = await istemciAl();
      await islevCagir(
        istemci,
        "baglan",
        { body: { islem: "youtube", girdi, marka_id: markaId } },
        "YouTube hesabı eklenemedi.",
      );
    },

    async izinBaslat(platform, markaId) {
      const istemci = await istemciAl();
      const veri = await islevCagir(
        istemci,
        "baglan",
        { body: { islem: "izin", platform, marka_id: markaId } },
        "İzin başlatılamadı.",
      );
      if (!veri || typeof veri.adres !== "string" || veri.adres.trim() === "") {
        throw new Error("İzin adresi alınamadı.");
      }
      return veri.adres;
    },

    /** Her alt dizi tek video olur: elle birleştirme ve ayırma. */
    async videoGrupla(gruplar) {
      const istemci = await istemciAl();
      for (const kimlikler of gruplar) {
        await dbCagri(
          () => istemci.from("gonderiler").update({ grup: crypto.randomUUID() }).in("id", kimlikler),
          "Videolar güncellenemedi.",
        );
      }
    },

    async planKaydet(kayit = {}) {
      const istemci = await istemciAl();
      const { id, ...alanlar } = kayit;
      const temiz = {};
      if (alanlar.baslik !== undefined) temiz.baslik = alanlar.baslik;
      if (alanlar.notlar !== undefined) temiz.notlar = alanlar.notlar ?? "";
      if (alanlar.marka_id !== undefined) temiz.marka_id = alanlar.marka_id;
      if (alanlar.platformlar !== undefined) {
        temiz.platformlar = Array.isArray(alanlar.platformlar) ? alanlar.platformlar : [];
      }
      if (alanlar.durum !== undefined) temiz.durum = alanlar.durum;
      if (alanlar.hedef_tarih !== undefined) temiz.hedef_tarih = alanlar.hedef_tarih;
      if (alanlar.sira !== undefined) temiz.sira = alanlar.sira;

      if (id) {
        await dbCagri(
          () => istemci.from("video_plani").update(temiz).eq("id", id),
          "Plan güncellenemedi.",
        );
        return;
      }
      await dbCagri(
        () => istemci.from("video_plani").insert(temiz),
        "Plan kaydedilemedi.",
      );
    },

    async planSil(id) {
      const istemci = await istemciAl();
      await dbCagri(
        () => istemci.from("video_plani").delete().eq("id", id),
        "Plan silinemedi.",
      );
    },
  };
}
