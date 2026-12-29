// İncelemede bulunan hataların tekrarını önler.
import { test } from "node:test";
import assert from "node:assert/strict";
import { youtubeKanalBul, youtubeTopla } from "../supabase/functions/_ortak/youtube.ts";
import { tiktokTopla } from "../supabase/functions/_ortak/tiktok.ts";

const json = (govde: unknown, durum = 200) => new Response(JSON.stringify(govde), { status: durum });
const kanal = { id: "UC1", snippet: { title: "K" }, statistics: {}, contentDetails: { relatedPlaylists: { uploads: "UU1" } } };

for (const [girdi, alan, deger] of [
  ["https://www.youtube.com/@kozmolig/videos", "forHandle", "@kozmolig"],
  ["https://www.youtube.com/@%C3%B6rnek", "forHandle", "@örnek"],
  ["youtube.com/channel/UCabc/shorts", "id", "UCabc"],
] as const) {
  test(`YouTube adresi: ${girdi}`, async () => {
    let istenen = "";
    await youtubeKanalBul(girdi, "k", async (a) => { istenen = a; return json({ items: [kanal] }); });
    assert.equal(new URL(istenen).searchParams.get(alan), deger);
  });
}

test("YouTube: süresi 0 olan canlı yayın 'video' sayılır", async () => {
  const sonuc = await youtubeTopla("UC1", "k", async (a) =>
    a.includes("/channels") ? json({ items: [kanal] })
      : a.includes("/playlistItems") ? json({ items: [{ contentDetails: { videoId: "v" } }] })
        : json({ items: [{ id: "v", contentDetails: { duration: "P0D" } }] }));
  assert.equal(sonuc.gonderiler[0].tur, "video");
});

test("YouTube: ikinci sayfa 404 dönerse liste tam sayılmaz", async () => {
  await assert.rejects(youtubeTopla("UC1", "k", async (a) =>
    a.includes("/channels") ? json({ items: [kanal] })
      : a.includes("pageToken") ? json({}, 404)
        : a.includes("/playlistItems") ? json({ items: [{ contentDetails: { videoId: "v" } }], nextPageToken: "2" })
          : json({ items: [] })));
});

test("TikTok: imleç tam sayı olarak gönderilir", async () => {
  const govdeler: any[] = [];
  await tiktokTopla("e", async (a, ayar) => {
    if (a.includes("/user/info/")) return json({ data: { user: { open_id: "o" } }, error: { code: "ok" } });
    govdeler.push(JSON.parse(String(ayar?.body)));
    return json({ data: { videos: [], cursor: 1767000000000, has_more: govdeler.length === 1 }, error: { code: "ok" } });
  });
  assert.strictEqual(govdeler[1].cursor, 1767000000000);
});

test("Instagram: süre bilgisi yoksa izin bitmiş diye kaydedilmez", async () => {
  const { instagramIzinYenile } = await import("../supabase/functions/_ortak/instagram.ts");
  await assert.rejects(instagramIzinYenile("e", async () => json({ access_token: "y" })), { kod: "gecici" });
});
