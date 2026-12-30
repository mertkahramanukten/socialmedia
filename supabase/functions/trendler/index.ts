// Platformlarda haftanın en çok izlenenlerini okuyup yazar. Zamanlayıcı ya da panel sahibi çağırır.
import { hataYaniti, onIstek, sahipKimligi, yanit, yoneticiDb, youtubeAnahtari, zamanlayiciMi } from "../_ortak/sunucu.ts";
import { trendleriTopla } from "../_ortak/trendler.ts";

const getir = (girdi: string, ayar?: RequestInit) => fetch(girdi, { ...ayar, signal: AbortSignal.timeout(20_000) });

Deno.serve(async (istek) => {
  if (istek.method === "OPTIONS") return onIstek();
  if (istek.method !== "POST") return yanit({ hata: "Yalnızca POST." }, 405);
  try {
    const db = yoneticiDb();
    if (!zamanlayiciMi(istek) && !(await sahipKimligi(istek, db))) {
      return yanit({ hata: "Önce giriş yap." }, 401);
    }
    const { listeler, hatalar } = await trendleriTopla(youtubeAnahtari(), getir);
    for (const h of hatalar) console.error(`Trend listesi okunamadı (${h.bolge} ${h.liste}): ${h.mesaj}`);
    if (listeler.length) {
      const guncellendi = new Date().toISOString();
      const { error } = await db.from("trend_listeleri").upsert(listeler.map((l) => ({ ...l, guncellendi })));
      if (error) throw error;
    }
    // YouTube, API'sinden gelen veriyi yenilemeden 30 günden uzun saklamaya izin vermiyor.
    const { error } = await db.from("trend_listeleri").delete()
      .lt("guncellendi", new Date(Date.now() - 30 * 86_400_000).toISOString());
    if (error) throw error;
    return yanit({ yazilan: listeler.map((l) => `${l.bolge} ${l.liste} (${l.satirlar.length})`), hatalar });
  } catch (hata) {
    return hataYaniti(hata);
  }
});
