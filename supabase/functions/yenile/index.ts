// Bütün hesapları günceller. Zamanlayıcı ya da paneldeki "Yenile" çağırır.
import { hesabiGuncelle, type HesapSatiri } from "../_ortak/guncelle.ts";
import { hataYaniti, onIstek, sahipKimligi, yanit, yoneticiDb, zamanlayiciMi } from "../_ortak/sunucu.ts";

const AYNI_ANDA = 3;
const SURE_SINIRI = 90_000; // işlev süresi dolmadan yeni hesaba başlama
const YENI_SAYILIR = 2 * 60_000; // iki dakika içinde güncellenen hesabı yeniden okuma

Deno.serve(async (istek) => {
  if (istek.method === "OPTIONS") return onIstek();
  if (istek.method !== "POST") return yanit({ hata: "Yalnızca POST." }, 405);
  try {
    const db = yoneticiDb();
    if (!zamanlayiciMi(istek) && !(await sahipKimligi(istek, db))) {
      return yanit({ hata: "Önce giriş yap." }, 401);
    }
    const { data, error } = await db.from("hesaplar")
      .select("id, platform, harici_id, son_guncelleme")
      .order("son_guncelleme", { ascending: true, nullsFirst: true });
    if (error) throw error;

    const baslangic = Date.now();
    const sayac = { basarili: 0, hatali: 0, atlanan: 0 };
    const sira = [...data];
    const isci = async () => {
      for (let hesap = sira.shift(); hesap; hesap = sira.shift()) {
        const yeni = hesap.son_guncelleme && Date.now() - Date.parse(hesap.son_guncelleme) < YENI_SAYILIR;
        if (yeni || Date.now() - baslangic > SURE_SINIRI) sayac.atlanan++;
        else sayac[await hesabiGuncelle(db, hesap as HesapSatiri)]++;
      }
    };
    await Promise.all(Array.from({ length: AYNI_ANDA }, isci));
    return yanit(sayac);
  } catch (hata) {
    return hataYaniti(hata);
  }
});
