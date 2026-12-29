import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PlatformHatasi,
  type Getir,
} from "../supabase/functions/_ortak/turler.ts";
import {
  youtubeKanalBul,
  youtubeTopla,
} from "../supabase/functions/_ortak/youtube.ts";

type SahteCevap = { durum?: number; govde: unknown };

function sahteGetir(
  cevap: (url: URL, sira: number) => SahteCevap,
): { getir: Getir; adresler: string[]; urller: URL[] } {
  const adresler: string[] = [];
  const urller: URL[] = [];
  const getir: Getir = async (girdi) => {
    const url = new URL(girdi);
    adresler.push(girdi);
    urller.push(url);
    const sonuc = cevap(url, adresler.length - 1);
    return new Response(JSON.stringify(sonuc.govde), {
      status: sonuc.durum ?? 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { getir, adresler, urller };
}

function kanalVerisi(id = "UCabcdefghijklmnopqrstuv") {
  return {
    items: [
      {
        id,
        snippet: {
          title: "Deneme Kanalı",
          customUrl: "@deneme",
          thumbnails: {
            high: { url: "https://i.ytimg.com/high.jpg" },
            default: { url: "https://i.ytimg.com/default.jpg" },
          },
        },
        statistics: {
          subscriberCount: "1234",
          viewCount: "987654",
          videoCount: "12",
        },
        contentDetails: {
          relatedPlaylists: { uploads: "UUabcdefghijklmnopqrstuv" },
        },
      },
    ],
  };
}

function videoVerisi(id: string, sure = "PT10S", like = "5") {
  return {
    id,
    snippet: {
      title: "Video " + id,
      publishedAt: "2026-01-02T03:04:05Z",
      thumbnails: {
        medium: { url: "https://i.ytimg.com/medium-" + id + ".jpg" },
        default: { url: "https://i.ytimg.com/default-" + id + ".jpg" },
      },
    },
    statistics: {
      viewCount: "100",
      likeCount: like,
      commentCount: "3",
    },
    contentDetails: { duration: sure },
  };
}

async function hataBekle(
  calistir: () => Promise<unknown>,
  kod: string,
): Promise<PlatformHatasi> {
  try {
    await calistir();
  } catch (e) {
    assert.ok(e instanceof PlatformHatasi);
    assert.equal(e.kod, kod);
    return e;
  }
  assert.fail("PlatformHatasi bekleniyordu");
}

test("kanal girdisi biçimlerinin hepsi doğru parametreye çevrilir", async () => {
  const durumlar: Array<{ girdi: string; alan: string; deger: string }> = [
    { girdi: "UCabcdefghijklmnopqrstuv", alan: "id", deger: "UCabcdefghijklmnopqrstuv" },
    { girdi: "@deneme", alan: "forHandle", deger: "@deneme" },
    { girdi: "deneme", alan: "forHandle", deger: "@deneme" },
    { girdi: "youtube.com/@deneme", alan: "forHandle", deger: "@deneme" },
    { girdi: "https://www.youtube.com/@deneme", alan: "forHandle", deger: "@deneme" },
    { girdi: "youtube.com/channel/UCabcdefghijklmnopqrstuv", alan: "id", deger: "UCabcdefghijklmnopqrstuv" },
    { girdi: "https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv", alan: "id", deger: "UCabcdefghijklmnopqrstuv" },
  ];

  for (const d of durumlar) {
    const { getir, urller } = sahteGetir(() => ({ govde: kanalVerisi() }));
    const hesap = await youtubeKanalBul(d.girdi, "ANAHTAR", getir);
    assert.equal(hesap.harici_id, "UCabcdefghijklmnopqrstuv");
    assert.equal(urller.length, 1);
    assert.equal(urller[0].pathname, "/youtube/v3/channels");
    assert.equal(urller[0].searchParams.get(d.alan), d.deger);
    assert.equal(urller[0].searchParams.get("part"), "snippet,statistics,contentDetails");
  }
});

test("gizli abone sayısı null döner, toplam beğeni null olur", async () => {
  const veri = kanalVerisi();
  veri.items[0].statistics = {
    subscriberCount: "1234",
    hiddenSubscriberCount: true,
    viewCount: "987654",
    videoCount: "12",
  } as any;
  const { getir } = sahteGetir(() => ({ govde: veri }));
  const hesap = await youtubeKanalBul("@deneme", "ANAHTAR", getir);
  assert.equal(hesap.takipci, null);
  assert.equal(hesap.toplam_begeni, null);
  assert.equal(hesap.toplam_izlenme, 987654);
  assert.equal(hesap.gonderi_sayisi, 12);
});

test("eksik likeCount null döner", async () => {
  const video = videoVerisi("v1") as any;
  delete video.statistics.likeCount;
  const { getir } = sahteGetir((url) => {
    if (url.pathname.endsWith("/channels")) return { govde: kanalVerisi() };
    if (url.pathname.endsWith("/playlistItems")) {
      return {
        govde: { items: [{ contentDetails: { videoId: "v1" } }] },
      };
    }
    return { govde: { items: [video] } };
  });
  const sonuc = await youtubeTopla("UCabcdefghijklmnopqrstuv", "ANAHTAR", getir);
  assert.equal(sonuc.gonderiler.length, 1);
  const gonderi = sonuc.gonderiler[0];
  assert.equal(gonderi.begeni, null);
  assert.equal(gonderi.izlenme, 100);
  assert.equal(gonderi.yorum, 3);
  assert.equal(gonderi.paylasim, null);
  assert.equal(gonderi.kaydetme, null);
  assert.equal(gonderi.url, "https://www.youtube.com/watch?v=v1");
  assert.equal(gonderi.kapak_url, "https://i.ytimg.com/medium-v1.jpg");
});

test("süre sınırı: 180 sn kısa, 181 sn video, P1DT2H3M4S çözülür", async () => {
  const videolar = [
    videoVerisi("d180", "PT180S"),
    videoVerisi("d181", "PT181S"),
    videoVerisi("dbuyuk", "P1DT2H3M4S"),
  ];
  const { getir } = sahteGetir((url) => {
    if (url.pathname.endsWith("/channels")) return { govde: kanalVerisi() };
    if (url.pathname.endsWith("/playlistItems")) {
      return {
        govde: {
          items: videolar.map((v) => ({ contentDetails: { videoId: v.id } })),
        },
      };
    }
    return { govde: { items: videolar } };
  });
  const sonuc = await youtubeTopla("UCabcdefghijklmnopqrstuv", "ANAHTAR", getir);
  assert.deepEqual(
    sonuc.gonderiler.map((g) => [g.harici_id, g.tur]),
    [
      ["d180", "kisa"],
      ["d181", "video"],
      ["dbuyuk", "video"],
    ],
  );
});

test("120 videoluk kanal sayfalanır ve 50'lik gruplarla istenir", async () => {
  const idler = Array.from({ length: 120 }, (_, i) => "v" + i);
  const grupBoyutlari: number[] = [];
  let playlistCagrisi = 0;
  const { getir } = sahteGetir((url) => {
    if (url.pathname.endsWith("/channels")) return { govde: kanalVerisi() };
    if (url.pathname.endsWith("/playlistItems")) {
      playlistCagrisi++;
      assert.equal(url.searchParams.get("maxResults"), "50");
      assert.equal(url.searchParams.get("playlistId"), "UUabcdefghijklmnopqrstuv");
      const token = url.searchParams.get("pageToken");
      const sayfa = token ? Number(token.slice(1)) : 1;
      const dilim = idler.slice((sayfa - 1) * 50, sayfa * 50);
      const govde: any = {
        items: dilim.map((id) => ({ contentDetails: { videoId: id } })),
      };
      if (sayfa < 3) govde.nextPageToken = "p" + (sayfa + 1);
      return { govde };
    }
    const ids = (url.searchParams.get("id") ?? "").split(",");
    grupBoyutlari.push(ids.length);
    return { govde: { items: ids.map((id) => videoVerisi(id)) } };
  });
  const sonuc = await youtubeTopla("UCabcdefghijklmnopqrstuv", "ANAHTAR", getir);
  assert.equal(sonuc.tam, true);
  assert.equal(sonuc.gonderiler.length, 120);
  assert.equal(sonuc.gonderiler[0].harici_id, "v0");
  assert.equal(sonuc.gonderiler[119].harici_id, "v119");
  assert.equal(playlistCagrisi, 3);
  assert.deepEqual(grupBoyutlari, [50, 50, 20]);
});

test("500 video sınırında 10 sayfa okunur ve tam false olur", async () => {
  const idler = Array.from({ length: 500 }, (_, i) => "v" + i);
  const grupBoyutlari: number[] = [];
  let playlistCagrisi = 0;
  const { getir } = sahteGetir((url) => {
    if (url.pathname.endsWith("/channels")) return { govde: kanalVerisi() };
    if (url.pathname.endsWith("/playlistItems")) {
      playlistCagrisi++;
      const token = url.searchParams.get("pageToken");
      const sayfa = token ? Number(token.slice(1)) : 1;
      const dilim = idler.slice((sayfa - 1) * 50, sayfa * 50);
      return {
        govde: {
          items: dilim.map((id) => ({ contentDetails: { videoId: id } })),
          nextPageToken: "p" + (sayfa + 1),
        },
      };
    }
    const ids = (url.searchParams.get("id") ?? "").split(",");
    grupBoyutlari.push(ids.length);
    return { govde: { items: ids.map((id) => videoVerisi(id)) } };
  });
  const sonuc = await youtubeTopla("UCabcdefghijklmnopqrstuv", "ANAHTAR", getir);
  assert.equal(sonuc.gonderiler.length, 500);
  assert.equal(sonuc.tam, false);
  assert.equal(playlistCagrisi, 10);
  assert.equal(grupBoyutlari.length, 10);
  assert.ok(grupBoyutlari.every((n) => n === 50));
});

test("boş kanalın uploads listesi 404 dönce gonderiler boş ve tam true olur", async () => {
  const { getir, urller } = sahteGetir((url) => {
    if (url.pathname.endsWith("/channels")) return { govde: kanalVerisi() };
    return {
      durum: 404,
      govde: { error: { code: 404, message: "playlist bulunamadı" } },
    };
  });
  const sonuc = await youtubeTopla("UCabcdefghijklmnopqrstuv", "ANAHTAR", getir);
  assert.deepEqual(sonuc.gonderiler, []);
  assert.equal(sonuc.tam, true);
  assert.equal(urller.length, 2);
  assert.equal(urller[1].pathname, "/youtube/v3/playlistItems");
});

test("403 quotaExceeded ve rateLimitExceeded kota hatası verir", async () => {
  for (const neden of ["quotaExceeded", "rateLimitExceeded"]) {
    const { getir } = sahteGetir(() => ({
      durum: 403,
      govde: {
        error: {
          code: 403,
          message: "Kota aşıldı",
          errors: [{ reason: neden }],
        },
      },
    }));
    const hata = await hataBekle(
      () => youtubeKanalBul("@deneme", "ANAHTAR", getir),
      "kota",
    );
    assert.equal(hata.kod, "kota");
  }
});

test("bulunamayan kanal bulunamadi hatası verir", async () => {
  for (const cevap of [
    { govde: { items: [] } },
    { durum: 404, govde: { error: { code: 404, message: "yok" } } },
  ]) {
    const { getir } = sahteGetir(() => cevap);
    const hata = await hataBekle(
      () => youtubeKanalBul("yokboylekanal", "ANAHTAR", getir),
      "bulunamadi",
    );
    assert.equal(hata.kod, "bulunamadi");
  }
  const { getir } = sahteGetir((url) => {
    if (url.pathname.endsWith("/channels")) return { govde: { items: [] } };
    return { govde: { items: [] } };
  });
  await hataBekle(
    () => youtubeTopla("UCyok", "ANAHTAR", getir),
    "bulunamadi",
  );
});

test("hata mesajında API anahtarı ve tam adres geçmez", async () => {
  const anahtar = "COK_GIZLI_ANAHTAR_12345";
  const { getir } = sahteGetir(() => ({
    durum: 403,
    govde: {
      error: {
        code: 403,
        status: "PERMISSION_DENIED",
        message: "Anahtar geçersiz: " + anahtar,
        errors: [{ reason: "forbidden" }],
      },
    },
  }));
  const hata = await hataBekle(
    () => youtubeKanalBul("@deneme", anahtar, getir),
    "izin_bitti",
  );
  assert.ok(!hata.message.includes(anahtar));
  assert.ok(!hata.message.includes("googleapis.com"));
});

test("ağ hatası sırasında da API anahtarı sızmaz", async () => {
  const anahtar = "AG_ANAHTARI_999";
  const getir: Getir = async (adres) => {
    throw new Error("bağlantı koptu: " + adres);
  };
  const hata = await hataBekle(
    () => youtubeKanalBul("@deneme", anahtar, getir),
    "gecici",
  );
  assert.ok(!hata.message.includes(anahtar));
  assert.ok(!hata.message.includes("googleapis.com"));
});
