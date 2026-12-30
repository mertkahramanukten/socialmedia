import { test } from "node:test";
import assert from "node:assert/strict";
import { PlatformHatasi, type Getir } from "../supabase/functions/_ortak/turler.ts";
import { buzzlyticsListesi, tiktokTurkiye, trendleriTopla, youtubeTrend } from "../supabase/functions/_ortak/trendler.ts";

const SIMDI = Date.parse("2026-12-30T06:00:00Z");
const once = (gun: number) => new Date(SIMDI - gun * 86_400_000).toISOString();
const json = (govde: unknown, durum = 200) => new Response(JSON.stringify(govde), { status: durum });

interface SahteVideo { id: string; baslik?: string; izlenme: number; sure?: string; dil?: string; kanal?: string; canli?: string; begeni?: number }
/** YouTube'un arama, video ve kanal yanıtlarını taklit eder; arama 50'şer sayfalanır. */
function sahteYoutube(videolar: SahteVideo[], ulkeler: Record<string, string> = {}) {
  const urller: URL[] = [];
  const getir: Getir = async (girdi) => {
    const url = new URL(girdi);
    urller.push(url);
    if (url.pathname.endsWith("/search")) {
      const bas = Number(url.searchParams.get("pageToken") ?? 0);
      const uzun = url.searchParams.get("videoDuration") === "long";
      const liste = uzun ? [] : videolar;
      return json({
        items: liste.slice(bas, bas + 50).map((v) => ({ id: { videoId: v.id } })),
        ...(bas + 50 < liste.length ? { nextPageToken: String(bas + 50) } : {}),
      });
    }
    const kimlikler = (url.searchParams.get("id") ?? "").split(",");
    if (url.pathname.endsWith("/channels")) {
      return json({ items: kimlikler.map((id) => ({ id, snippet: { country: ulkeler[id] } })) });
    }
    return json({
      items: videolar.filter((v) => kimlikler.includes(v.id)).map((v) => ({
        id: v.id,
        snippet: {
          title: v.baslik ?? v.id, channelTitle: `Kanal ${v.id}`, channelId: v.kanal ?? `UC${v.id}`, publishedAt: once(2),
          defaultAudioLanguage: v.dil, liveBroadcastContent: v.canli ?? "none", thumbnails: { medium: { url: `https://i.ytimg.com/${v.id}.jpg` } },
        },
        statistics: { viewCount: String(v.izlenme), ...(v.begeni === undefined ? {} : { likeCount: String(v.begeni) }) },
        contentDetails: { duration: v.sure ?? "PT30S" },
      })),
    });
  };
  return { getir, urller };
}

test("YouTube dünya: son 7 günün en çok izlenen on Shorts'u, sayıya göre sıralı", async () => {
  const videolar = Array.from({ length: 14 }, (_, i) => ({ id: `v${i}`, izlenme: 1000 + i }));
  const { getir, urller } = sahteYoutube([...videolar, { id: "uzun", izlenme: 9e6, sure: "PT3M30S" }, { id: "canli", izlenme: 9e6, canli: "live" }]);
  const liste = await youtubeTrend("dunya", "kisa", "anahtar", getir, SIMDI);
  assert.equal(liste.length, 10);
  assert.deepEqual(liste[0], {
    baslik: "v13", kanal: "Kanal v13", url: "https://www.youtube.com/shorts/v13", kapak_url: "https://i.ytimg.com/v13.jpg",
    izlenme: 1013, yayin_tarihi: once(2),
  });
  const arama = urller[0].searchParams;
  assert.equal(arama.get("order"), "viewCount");
  assert.equal(arama.get("type"), "video");
  assert.equal(arama.get("publishedAfter"), "2026-12-23T06:00:00Z");
  assert.equal(arama.get("videoDuration"), "short");
  assert.equal(arama.get("regionCode"), null);
});

test("YouTube Türkiye: Türkçe ya da Türkiye'den olmayan video listeye girmez", async () => {
  const { getir, urller } = sahteYoutube([
    { id: "yabanci", izlenme: 9000 }, { id: "ses", izlenme: 500, dil: "tr-TR" }, { id: "ulke", izlenme: 700, kanal: "UCtr" },
    { id: "harf", izlenme: 600, baslik: "Şaşırtan kapı" }, { id: "azeri", izlenme: 800, baslik: "Şəkər və ağıl" },
    { id: "ingilizce", izlenme: 900, baslik: "İstanbul walk", dil: "en" },
  ], { UCtr: "TR" });
  const liste = await youtubeTrend("tr", "kisa", "anahtar", getir, SIMDI);
  assert.deepEqual(liste.map((v) => v.url.split("/").at(-1)), ["ulke", "harf", "ses"]);
  assert.equal(urller[0].searchParams.get("regionCode"), "TR");
  assert.equal(urller[0].searchParams.get("relevanceLanguage"), "tr");
});

test("YouTube Türkiye: on video bulunana kadar sayfa çevrilir, sınırı aşmaz", async () => {
  const karisik = Array.from({ length: 400 }, (_, i) => ({ id: `v${i}`, izlenme: 1000 - i, dil: i % 12 === 0 ? "tr" : "en" }));
  const ilk = sahteYoutube(karisik);
  assert.equal((await youtubeTrend("tr", "kisa", "a", ilk.getir, SIMDI)).length, 10);
  const aramalar = (u: URL[]) => u.filter((x) => x.pathname.endsWith("/search")).length;
  assert.equal(aramalar(ilk.urller), 3);
  const yok = sahteYoutube(karisik.map((v) => ({ ...v, dil: "en" })));
  assert.deepEqual(await youtubeTrend("tr", "kisa", "a", yok.getir, SIMDI), []);
  assert.equal(aramalar(yok.urller), 4);
});

test("YouTube uzun video: üç dakikadan uzunlar, izleme adresiyle", async () => {
  const { getir, urller } = sahteYoutube([{ id: "kisa", izlenme: 9000, sure: "PT2M" }, { id: "dizi", izlenme: 800, sure: "PT2H10M" }]);
  const liste = await youtubeTrend("dunya", "video", "a", getir, SIMDI);
  assert.deepEqual(liste.map((v) => v.url), ["https://www.youtube.com/watch?v=dizi"]);
  assert.deepEqual(urller.filter((u) => u.pathname.endsWith("/search")).map((u) => u.searchParams.get("videoDuration")).sort(), ["long", "medium"]);
});

test("YouTube: reklama benzeyen video alınmaz, beğenisi gizli olan kalır", async () => {
  const { getir } = sahteYoutube([
    { id: "reklam", izlenme: 10_000_000, begeni: 900 }, { id: "gercek", izlenme: 9_000_000, begeni: 90_000 }, { id: "gizli", izlenme: 8_000_000 },
  ]);
  const liste = await youtubeTrend("dunya", "kisa", "a", getir, SIMDI);
  assert.deepEqual(liste.map((v) => v.baslik), ["gercek", "gizli"]);
});

const tiktok = (id: string, ek = {}) => ({
  id, url: `https://www.tiktok.com/@biri/video/${id}`, text: "Başlık #kesfet", created_at: once(3), play_count: 1000, like_count: 50,
  author: { username: "biri" }, cover_url: "https://cdn.endless.software/a.webp", ...ek,
});

test("TikTok Türkiye: eskiler ve reklama benzeyenler ayıklanır, aynı video bir kez yazılır", async () => {
  const govde = {
    videos: [tiktok("1"), tiktok("2", { play_count: 5000, like_count: 400 }), tiktok("3", { play_count: 9e6, like_count: 900 }),
      tiktok("4", { created_at: once(8), play_count: 9e6, like_count: 9e5 }), tiktok("5", { url: "https://baska.example/x" })],
    longest: [{ video: tiktok("2", { play_count: 5000, like_count: 400 }) }, { video: tiktok("6", { play_count: 3000 }) }],
  };
  const adresler: string[] = [];
  const liste = await tiktokTurkiye(async (a) => { adresler.push(a); return json(govde); }, SIMDI);
  assert.deepEqual(adresler, ["https://api.endless.app/social/tiktok-trends/public/turkey"]);
  assert.deepEqual(liste.map((v) => v.izlenme), [5000, 3000, 1000]);
  assert.deepEqual(liste[0], {
    baslik: "Başlık #kesfet", kanal: "@biri", url: "https://www.tiktok.com/@biri/video/2", kapak_url: "https://cdn.endless.software/a.webp",
    izlenme: 5000, yayin_tarihi: once(3),
  });
});

const buzz = (ogeler: unknown[]) => `<html><script type="application/ld+json">{"@type":"BreadcrumbList","itemListElement":[]}</script>
<script type="application/ld+json">${JSON.stringify({ "@type": "ItemList", itemListElement: ogeler })}</script></html>`;

test("Buzzlytics: ad, başlık ve sayı ayrılır, başka siteye giden satır alınmaz", async () => {
  const sayfa = buzz([
    { position: 1, name: "@charlidamelio: dc @ace (19.7M views)", url: "https://www.tiktok.com/@charlidamelio/video/7722179906448166158" },
    { position: 2, name: "@jimin: post (16M views)", url: "https://www.tiktok.com/@jimin/video/7722165316494626069" },
    { position: 3, name: "@az: Saat 10:30 (canlı) (950.5K views)", url: "https://www.tiktok.com/@az/video/7722165316494626070" },
    { position: 3, name: "@ses: original sound - ses (1K views)", url: "https://www.tiktok.com/@ses/video/7722165316494626071" },
    { position: 4, name: "@x: y (9M views)", url: "https://kotu.example/tiktok.com/" }, { position: 5, name: "biçimi bozuk", url: "https://www.tiktok.com/@a/video/1" },
  ]);
  const liste = await buzzlyticsListesi("tiktok", async () => new Response(sayfa));
  assert.deepEqual(liste.map((v) => [v.kanal, v.baslik, v.izlenme]), [["@charlidamelio", "dc @ace", 19_700_000], ["@jimin", "", 16_000_000], ["@az", "Saat 10:30 (canlı)", 950_500], ["@ses", "", 1000]]);
  assert.equal(liste[0].yayin_tarihi, new Date(Number(7722179906448166158n >> 32n) * 1000).toISOString());
  assert.equal(liste[0].kapak_url, null);
});

test("Buzzlytics Instagram: tarih bilinmiyorsa uydurulmaz", async () => {
  const adresler: string[] = [];
  const liste = await buzzlyticsListesi("instagram", async (a) => {
    adresler.push(a);
    return new Response(buzz([{ name: "@therock: THE ROCK (17.8M views)", url: "https://www.instagram.com/reel/DhYO4lPhBV7/" }]));
  });
  assert.deepEqual(adresler, ["https://www.buzzlytics.io/data/most-viewed/instagram"]);
  assert.deepEqual(liste, [{ baslik: "THE ROCK", kanal: "@therock", url: "https://www.instagram.com/reel/DhYO4lPhBV7/", kapak_url: null, izlenme: 17_800_000, yayin_tarihi: null }]);
});

test("kaynak yanıt vermezse ya da biçimi değişirse hata verir, boş liste yazdırmaz", async () => {
  await assert.rejects(tiktokTurkiye(async () => json({}, 503), SIMDI), PlatformHatasi);
  await assert.rejects(tiktokTurkiye(async () => json({ videos: "?" }), SIMDI), PlatformHatasi);
  await assert.rejects(buzzlyticsListesi("tiktok", async () => new Response("<html></html>")), PlatformHatasi);
});

test("bir kaynağın bozulması öbür listeleri durdurmaz", async () => {
  const yt = sahteYoutube([{ id: "a", izlenme: 10, dil: "tr" }, { id: "b", izlenme: 20, dil: "tr", sure: "PT10M" }]);
  const sonuc = await trendleriTopla("anahtar", async (a, ayar) => {
    if (a.includes("googleapis.com")) return yt.getir(a, ayar);
    if (a.includes("endless.app")) return json({}, 500);
    return new Response(buzz([{ name: "@a: b (1M views)", url: a.includes("tiktok") ? "https://www.tiktok.com/@a/video/7722179906448166158" : "https://www.instagram.com/reel/x/" }]));
  }, SIMDI);
  const adi = (l: { bolge: string; liste: string }) => `${l.bolge} ${l.liste}`;
  assert.deepEqual(sonuc.listeler.map(adi).sort(), ["dunya instagram", "dunya kisa", "dunya tiktok", "dunya video", "tr kisa", "tr video"]);
  assert.deepEqual(sonuc.hatalar.map(adi), ["tr tiktok"]);
  assert.ok(!JSON.stringify(sonuc.hatalar).includes("anahtar"));
});
