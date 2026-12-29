import test from "node:test";
import assert from "node:assert/strict";
import {
  instagramHesaplari,
  instagramIzinAdresi,
  instagramKodDegistir,
  instagramTopla,
  type InstagramAyar,
} from "../supabase/functions/_ortak/instagram.ts";
import { PlatformHatasi } from "../supabase/functions/_ortak/turler.ts";
import type { Getir } from "../supabase/functions/_ortak/turler.ts";

const AYAR: InstagramAyar = {
  uygulamaKimligi: "uygulama-123",
  uygulamaSirri: "cok-gizli-sir",
  yapilandirmaKimligi: "yapilandirma-456",
  donusAdresi: "https://panel.example/geri",
};
const SIMDI = new Date("2026-01-01T00:00:00.000Z");

function yanit(govde: unknown, durum = 200): Response {
  return new Response(JSON.stringify(govde), {
    status: durum,
    headers: { "Content-Type": "application/json" },
  });
}

interface Cagri {
  girdi: string;
  ayar?: RequestInit;
}

function sahteGetir(
  cevap: (girdi: string, ayar?: RequestInit) => Response | Promise<Response>,
): { getir: Getir; cagrilar: Cagri[] } {
  const cagrilar: Cagri[] = [];
  const getir: Getir = async (girdi, ayar) => {
    cagrilar.push({ girdi, ayar });
    return await cevap(girdi, ayar);
  };
  return { getir, cagrilar };
}

function hesapVerisi() {
  return {
    id: "1784",
    username: "deneme",
    name: "Deneme Hesabı",
    profile_picture_url: "https://cdn.example/avatar.jpg",
    followers_count: 1500,
    media_count: 3,
  };
}

function medya(id: string, ekstra: Record<string, unknown> = {}) {
  return {
    id,
    caption: `başlık ${id}`,
    media_type: "IMAGE",
    media_product_type: "FEED",
    permalink: `https://www.instagram.com/p/${id}/`,
    thumbnail_url: null,
    media_url: `https://cdn.example/${id}.jpg`,
    timestamp: "2026-01-01T00:00:00+0000",
    like_count: 10,
    comments_count: 2,
    ...ekstra,
  };
}

function insightsVerisi(izlenme: number, kaydetme: number, paylasim: number) {
  return {
    data: [
      { name: "views", values: [{ value: izlenme }] },
      { name: "saved", values: [{ value: kaydetme }] },
      { name: "shares", values: [{ value: paylasim }] },
    ],
  };
}

test("izin adresi Meta'nın verdiği giriş adresiyle aynı parametreleri taşır", () => {
  const adres = new URL(instagramIzinAdresi(AYAR, "durum-123"));
  assert.equal(
    adres.origin + adres.pathname,
    "https://www.facebook.com/dialog/oauth",
  );
  assert.deepEqual(Object.fromEntries(adres.searchParams), {
    client_id: AYAR.uygulamaKimligi,
    config_id: AYAR.yapilandirmaKimligi,
    redirect_uri: AYAR.donusAdresi,
    response_type: "code",
    override_default_response_type: "true",
    state: "durum-123",
    prompt: "login",
  });
});

test("kod değişimi: süresiz izin bitiş tarihi olmadan kaydedilir", async () => {
  const { getir, cagrilar } = sahteGetir(() =>
    yanit({ access_token: "suresiz-token", token_type: "bearer" }),
  );

  const izin = await instagramKodDegistir("KOD123", AYAR, getir, SIMDI);

  assert.equal(cagrilar.length, 1);
  const adres = new URL(cagrilar[0].girdi);
  assert.equal(
    adres.origin + adres.pathname,
    "https://graph.facebook.com/v27.0/oauth/access_token",
  );
  assert.deepEqual(Object.fromEntries(adres.searchParams), {
    client_id: AYAR.uygulamaKimligi,
    client_secret: AYAR.uygulamaSirri,
    redirect_uri: AYAR.donusAdresi,
    code: "KOD123",
  });
  assert.deepEqual(izin, {
    erisim: "suresiz-token",
    erisim_bitis: null,
    yenileme: null,
    yenileme_bitis: null,
  });
});

test("kod değişimi: süre gelirse bitiş tarihi hesaplanır, 0 süresiz sayılır", async () => {
  const sureli = await instagramKodDegistir(
    "K",
    AYAR,
    sahteGetir(() => yanit({ access_token: "t", expires_in: 3600 })).getir,
    SIMDI,
  );
  assert.equal(sureli.erisim_bitis, "2026-01-01T01:00:00.000Z");

  const sifir = await instagramKodDegistir(
    "K",
    AYAR,
    sahteGetir(() => yanit({ access_token: "t", expires_in: 0 })).getir,
    SIMDI,
  );
  assert.equal(sifir.erisim_bitis, null);
});

test("kod değişimi: anahtar gelmezse hata verir", async () => {
  await assert.rejects(
    instagramKodDegistir("K", AYAR, sahteGetir(() => yanit({})).getir, SIMDI),
    { kod: "gecici" },
  );
});

test("izin verilen bütün Instagram hesapları bulunur", async () => {
  const { getir, cagrilar } = sahteGetir(() =>
    yanit({ data: [{ id: "1784", username: "a" }, { id: "1785", username: "b" }, {}] }),
  );

  assert.deepEqual(await instagramHesaplari("erisim-token", getir), ["1784", "1785"]);

  const adres = new URL(cagrilar[0].girdi);
  assert.equal(
    adres.origin + adres.pathname,
    "https://graph.facebook.com/v27.0/me/assigned_instagram_accounts",
  );
  assert.equal(adres.searchParams.get("access_token"), "erisim-token");
});

test("hiç Instagram hesabı seçilmediyse bulunamadi hatası verir", async () => {
  await assert.rejects(
    instagramHesaplari("t", sahteGetir(() => yanit({ data: [] })).getir),
    { kod: "bulunamadi" },
  );
});

test("hesap yanıtını hesap özetine çevirir", async () => {
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") {
      assert.ok(
        girdi.includes(
          "fields=id,username,name,profile_picture_url,followers_count,media_count",
        ),
      );
      assert.equal(adres.searchParams.get("access_token"), "erisim-token");
      return yanit(hesapVerisi());
    }
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({ data: [] });
    }
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", "1784", getir);

  assert.deepEqual(toplama.hesap, {
    harici_id: "1784",
    kullanici_adi: "deneme",
    gorunen_ad: "Deneme Hesabı",
    profil_url: "https://www.instagram.com/deneme/",
    avatar_url: "https://cdn.example/avatar.jpg",
    takipci: 1500,
    toplam_izlenme: null,
    toplam_begeni: null,
    gonderi_sayisi: 3,
  });
  assert.equal(toplama.tam, true);
  assert.deepEqual(toplama.gonderiler, []);
});

test("70 gönderi iki sayfada tam olarak okunur", async () => {
  let medyaCagrisi = 0;
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") return yanit(hesapVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      medyaCagrisi++;
      const after = adres.searchParams.get("after");
      if (after === null) {
        return yanit({
          data: Array.from({ length: 50 }, (_, i) => medya(`a${i}`)),
          paging: {
            cursors: { after: "imlec-1" },
            next: "https://graph.facebook.com/sonraki",
          },
        });
      }
      assert.equal(after, "imlec-1");
      return yanit({
        data: Array.from({ length: 20 }, (_, i) => medya(`b${i}`)),
      });
    }
    if (adres.pathname.endsWith("/insights")) return yanit({ data: [] });
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", "1784", getir);

  assert.equal(medyaCagrisi, 2);
  assert.equal(toplama.gonderiler.length, 70);
  assert.equal(toplama.tam, true);
});

test("100'den fazla gönderide iki sayfa sonra tam false olur", async () => {
  let medyaCagrisi = 0;
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") return yanit(hesapVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      medyaCagrisi++;
      const after = adres.searchParams.get("after");
      if (after === null) {
        return yanit({
          data: Array.from({ length: 50 }, (_, i) => medya(`a${i}`)),
          paging: {
            cursors: { after: "imlec-1" },
            next: "https://graph.facebook.com/sonraki-1",
          },
        });
      }
      if (after === "imlec-1") {
        return yanit({
          data: Array.from({ length: 50 }, (_, i) => medya(`b${i}`)),
          paging: {
            cursors: { after: "imlec-2" },
            next: "https://graph.facebook.com/sonraki-2",
          },
        });
      }
      throw new Error("üçüncü sayfa istenmemeliydi");
    }
    if (adres.pathname.endsWith("/insights")) return yanit({ data: [] });
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", "1784", getir);

  assert.equal(medyaCagrisi, 2);
  assert.equal(toplama.gonderiler.length, 100);
  assert.equal(toplama.tam, false);
});

test("medya 400 dönerse caption ve media_product_type olmadan bir kez yeniden dener", async () => {
  const medyaAdresleri: string[] = [];
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") return yanit(hesapVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      medyaAdresleri.push(girdi);
      const alanlar = adres.searchParams.get("fields") ?? "";
      if (
        alanlar.includes("caption") ||
        alanlar.includes("media_product_type")
      ) {
        return yanit(
          { error: { code: 100, message: "caption desteklenmiyor" } },
          400,
        );
      }
      return yanit({
        data: [medya("p1", { caption: undefined, media_product_type: undefined })],
      });
    }
    if (adres.pathname.endsWith("/insights")) return yanit({ data: [] });
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", "1784", getir);

  assert.equal(medyaAdresleri.length, 2);
  const ilkAlanlar = new URL(medyaAdresleri[0]).searchParams.get("fields") ?? "";
  const ikinciAlanlar =
    new URL(medyaAdresleri[1]).searchParams.get("fields") ?? "";
  assert.ok(ilkAlanlar.includes("caption"));
  assert.ok(ilkAlanlar.includes("media_product_type"));
  assert.ok(!ikinciAlanlar.includes("caption"));
  assert.ok(!ikinciAlanlar.includes("media_product_type"));
  assert.equal(toplama.gonderiler.length, 1);
  assert.equal(toplama.gonderiler[0].baslik, "");
  assert.equal(toplama.tam, true);
});

test("tür eşlemesi ve kapak adresi doğru yapılır", async () => {
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") return yanit(hesapVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({
        data: [
          medya("1", {
            caption: "albüm başlığı",
            media_type: "CAROUSEL_ALBUM",
            thumbnail_url: "https://cdn.example/1-kapak.jpg",
            media_url: "https://cdn.example/1-ilk.jpg",
          }),
          medya("2", {
            caption: "görsel başlığı",
            media_type: "IMAGE",
            thumbnail_url: null,
            media_url: "https://cdn.example/2.jpg",
          }),
          medya("3", {
            caption: "video başlığı",
            media_type: "VIDEO",
            thumbnail_url: "https://cdn.example/3-kapak.jpg",
            media_url: "https://cdn.example/3.mp4",
          }),
        ],
      });
    }
    if (adres.pathname.endsWith("/insights")) return yanit({ data: [] });
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", "1784", getir);
  const [album, gorsel, reel] = toplama.gonderiler;

  assert.equal(album.tur, "album");
  assert.equal(gorsel.tur, "gorsel");
  assert.equal(reel.tur, "reel");
  assert.equal(album.kapak_url, "https://cdn.example/1-kapak.jpg");
  assert.equal(gorsel.kapak_url, "https://cdn.example/2.jpg");
  assert.equal(reel.kapak_url, "https://cdn.example/3-kapak.jpg");
  assert.equal(album.baslik, "albüm başlığı");
  assert.equal(gorsel.url, "https://www.instagram.com/p/2/");
  assert.equal(gorsel.begeni, 10);
  assert.equal(gorsel.yorum, 2);
  assert.equal(gorsel.yayin_tarihi, "2026-01-01T00:00:00+0000");
});

test("tek gönderinin insights hatası yalnızca o gönderiyi null bırakır", async () => {
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") return yanit(hesapVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({ data: [medya("p1"), medya("p2")] });
    }
    if (adres.pathname === "/v27.0/p1/insights") {
      return yanit(insightsVerisi(100, 5, 3));
    }
    if (adres.pathname === "/v27.0/p2/insights") {
      return yanit(
        { error: { code: 100, message: "insights alınamadı" } },
        500,
      );
    }
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", "1784", getir);
  const p1 = toplama.gonderiler.find((g) => g.harici_id === "p1");
  const p2 = toplama.gonderiler.find((g) => g.harici_id === "p2");
  assert.ok(p1);
  assert.ok(p2);

  assert.equal(p1.izlenme, 100);
  assert.equal(p1.kaydetme, 5);
  assert.equal(p1.paylasim, 3);
  assert.equal(p2.izlenme, null);
  assert.equal(p2.kaydetme, null);
  assert.equal(p2.paylasim, null);
  assert.equal(p2.begeni, 10);
  assert.equal(p2.yorum, 2);
});

test("boş insights verisi sayıları null bırakır", async () => {
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") return yanit(hesapVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({ data: [medya("p1"), medya("p2")] });
    }
    if (adres.pathname === "/v27.0/p1/insights") {
      return yanit({ data: [] });
    }
    if (adres.pathname === "/v27.0/p2/insights") {
      return yanit({
        data: [
          { name: "views", values: [] },
          { name: "saved", values: [{ value: null }] },
          { name: "shares" },
        ],
      });
    }
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", "1784", getir);

  for (const gonderi of toplama.gonderiler) {
    assert.equal(gonderi.izlenme, null);
    assert.equal(gonderi.kaydetme, null);
    assert.equal(gonderi.paylasim, null);
  }
});

test("insights 190 kodu izin_bitti yükseltir", async () => {
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") return yanit(hesapVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({ data: [medya("p1")] });
    }
    if (adres.pathname === "/v27.0/p1/insights") {
      return yanit({ error: { code: 190, message: "süresi doldu" } }, 400);
    }
    throw new Error("beklenmeyen adres");
  });

  await assert.rejects(
    () => instagramTopla("erisim-token", "1784", getir),
    (hata: unknown) => {
      assert.ok(hata instanceof PlatformHatasi);
      assert.equal(hata.kod, "izin_bitti");
      return true;
    },
  );
});

test("insights 4 kodu kota yükseltir", async () => {
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") return yanit(hesapVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({ data: [medya("p1")] });
    }
    if (adres.pathname === "/v27.0/p1/insights") {
      return yanit({ error: { code: 4, message: "kota" } }, 400);
    }
    throw new Error("beklenmeyen adres");
  });

  await assert.rejects(
    () => instagramTopla("erisim-token", "1784", getir),
    (hata: unknown) => {
      assert.ok(hata instanceof PlatformHatasi);
      assert.equal(hata.kod, "kota");
      return true;
    },
  );
});

test("insights istekleri aynı anda en çok 5 olur", async () => {
  let aktif = 0;
  let enFazla = 0;
  let insightsSayisi = 0;
  const { getir } = sahteGetir(async (girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/1784") return yanit(hesapVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({
        data: Array.from({ length: 12 }, (_, i) => medya(`p${i}`)),
      });
    }
    if (adres.pathname.endsWith("/insights")) {
      insightsSayisi++;
      aktif++;
      if (aktif > enFazla) enFazla = aktif;
      await new Promise((coz) => setTimeout(coz, 10));
      aktif--;
      return yanit({ data: [] });
    }
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", "1784", getir);

  assert.equal(insightsSayisi, 12);
  assert.equal(toplama.gonderiler.length, 12);
  assert.ok(enFazla <= 5, `en fazla eşzamanlılık ${enFazla}`);
  assert.equal(enFazla, 5);
});

test("hata mesajında izin, sır veya tam adres geçmez", async () => {
  const gizliToken = "gizli-erisim-token";
  const { getir: tokenGetir } = sahteGetir(() =>
    yanit(
      {
        error: {
          code: 190,
          message: `sır=${AYAR.uygulamaSirri} anahtar=${AYAR.uygulamaKimligi} https://graph.facebook.com/v27.0/oauth/access_token`,
        },
      },
      400,
    ),
  );
  try {
    await instagramKodDegistir("gizli-kod", AYAR, tokenGetir, SIMDI);
    assert.fail("hata bekleniyordu");
  } catch (hata) {
    assert.ok(hata instanceof PlatformHatasi);
    assert.ok(!hata.message.includes(AYAR.uygulamaSirri));
    assert.ok(!hata.message.includes(AYAR.uygulamaKimligi));
    assert.ok(!hata.message.includes("gizli-kod"));
    assert.ok(!hata.message.includes("https://"));
    assert.ok(!hata.message.includes("graph.facebook.com"));
  }

  const { getir: apiGetir } = sahteGetir(() =>
    yanit(
      {
        error: {
          code: 190,
          message: `Bearer ${gizliToken} ${AYAR.uygulamaSirri}`,
        },
      },
      401,
    ),
  );
  try {
    await instagramTopla(gizliToken, "1784", apiGetir);
    assert.fail("hata bekleniyordu");
  } catch (hata) {
    assert.ok(hata instanceof PlatformHatasi);
    assert.ok(!hata.message.includes(gizliToken));
    assert.ok(!hata.message.includes(AYAR.uygulamaSirri));
    assert.ok(!hata.message.includes("https://"));
    assert.ok(!hata.message.includes("graph.facebook.com"));
  }
});

test("okunamayan istatistiğin Meta hata numarası günlüğe yazılır", async (t) => {
  const uyari = t.mock.method(console, "warn", () => {});
  const { getir } = sahteGetir((girdi) => {
    const yol = new URL(girdi).pathname;
    if (yol === "/v27.0/1784") return yanit(hesapVerisi());
    if (yol === "/v27.0/1784/media") return yanit({ data: [medya("p1"), medya("p2")] });
    if (yol === "/v27.0/p1/insights") return yanit({ data: [] });
    return yanit({ error: { code: 100, error_subcode: 2108006, message: "gizli-metin" } }, 400);
  });

  await instagramTopla("erisim-token", "1784", getir);

  const satirlar = uyari.mock.calls.map((c) => c.arguments.join(" ")).sort();
  assert.equal(satirlar.length, 2);
  assert.match(satirlar[0], /p1.*izlenme boş/);
  assert.match(satirlar[1], /p2.*HTTP 400, kod 100\/2108006/);
  assert.doesNotMatch(satirlar.join(" "), /erisim-token|gizli-metin/);
});

test("izin hesabı artık görmüyorsa (100/33) yeniden bağlama istenir", async () => {
  const gorunmuyor = () => yanit({ error: { code: 100, error_subcode: 33, message: "x" } }, 400);
  await assert.rejects(instagramTopla("t", "1784", sahteGetir(gorunmuyor).getir), { kod: "izin_bitti" });

  // Aynı hata tek gönderide gelirse gönderi silinmiştir: hesap etkilenmez.
  const { getir } = sahteGetir((girdi) => {
    const yol = new URL(girdi).pathname;
    if (yol === "/v27.0/1784") return yanit(hesapVerisi());
    if (yol === "/v27.0/1784/media") return yanit({ data: [medya("p1")] });
    return gorunmuyor();
  });
  assert.equal((await instagramTopla("t", "1784", getir)).gonderiler[0].izlenme, null);
});
