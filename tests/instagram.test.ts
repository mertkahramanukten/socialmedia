import test from "node:test";
import assert from "node:assert/strict";
import {
  INSTAGRAM_KAPSAM,
  instagramIzinAdresi,
  instagramKodDegistir,
  instagramIzinYenile,
  instagramTopla,
  type InstagramAyar,
} from "../supabase/functions/_ortak/instagram.ts";
import { PlatformHatasi } from "../supabase/functions/_ortak/turler.ts";
import type { Getir } from "../supabase/functions/_ortak/turler.ts";

const AYAR: InstagramAyar = {
  uygulamaKimligi: "uygulama-123",
  uygulamaSirri: "cok-gizli-sir",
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

function govdeForm(ayar?: RequestInit): URLSearchParams {
  return new URLSearchParams(String(ayar?.body ?? ""));
}

function meVerisi() {
  return {
    user_id: "1784",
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

test("izin adresi bütün parametreleri taşır", () => {
  const adres = new URL(instagramIzinAdresi(AYAR, "durum-123"));
  assert.equal(
    adres.origin + adres.pathname,
    "https://www.instagram.com/oauth/authorize",
  );
  assert.equal(adres.searchParams.get("client_id"), AYAR.uygulamaKimligi);
  assert.equal(adres.searchParams.get("redirect_uri"), AYAR.donusAdresi);
  assert.equal(adres.searchParams.get("response_type"), "code");
  assert.equal(adres.searchParams.get("scope"), INSTAGRAM_KAPSAM);
  assert.equal(
    INSTAGRAM_KAPSAM,
    "instagram_business_basic,instagram_business_manage_insights",
  );
  assert.equal(adres.searchParams.get("state"), "durum-123");
  assert.equal(adres.searchParams.get("force_reauth"), "true");
  assert.equal([...adres.searchParams.keys()].length, 6);
});

test("kod değişimi: #_ atılır, data[] yanıtı kabul edilir, uzun ömürlü izne çevrilir", async () => {
  const { getir, cagrilar } = sahteGetir((girdi, ayar) => {
    const adres = new URL(girdi);
    if (girdi === "https://api.instagram.com/oauth/access_token") {
      assert.equal(ayar?.method, "POST");
      assert.equal(
        ayar?.headers?.["Content-Type"],
        "application/x-www-form-urlencoded",
      );
      const form = govdeForm(ayar);
      assert.equal(form.get("client_id"), AYAR.uygulamaKimligi);
      assert.equal(form.get("client_secret"), AYAR.uygulamaSirri);
      assert.equal(form.get("grant_type"), "authorization_code");
      assert.equal(form.get("redirect_uri"), AYAR.donusAdresi);
      assert.equal(form.get("code"), "KOD123");
      return yanit({
        data: [{ access_token: "kisa-token", expires_in: 3600 }],
      });
    }
    if (
      adres.origin + adres.pathname ===
      "https://graph.instagram.com/access_token"
    ) {
      assert.equal(adres.searchParams.get("grant_type"), "ig_exchange_token");
      assert.equal(adres.searchParams.get("client_secret"), AYAR.uygulamaSirri);
      assert.equal(adres.searchParams.get("access_token"), "kisa-token");
      return yanit({ access_token: "uzun-token", expires_in: 5184000 });
    }
    throw new Error("beklenmeyen adres");
  });

  const izin = await instagramKodDegistir("KOD123#_", AYAR, getir, SIMDI);

  assert.equal(cagrilar.length, 2);
  assert.equal(izin.erisim, "uzun-token");
  assert.equal(
    izin.erisim_bitis,
    new Date(SIMDI.getTime() + 5184000 * 1000).toISOString(),
  );
  assert.equal(izin.yenileme, null);
  assert.equal(izin.yenileme_bitis, null);
});

test("kod değişimi: üst düzey access_token yanıtını da kabul eder", async () => {
  const { getir } = sahteGetir((girdi) => {
    if (girdi === "https://api.instagram.com/oauth/access_token") {
      return yanit({ access_token: "ust-seviye-kisa", expires_in: 3600 });
    }
    if (girdi.startsWith("https://graph.instagram.com/access_token?")) {
      const adres = new URL(girdi);
      assert.equal(
        adres.searchParams.get("access_token"),
        "ust-seviye-kisa",
      );
      return yanit({ access_token: "ust-seviye-uzun", expires_in: 7200 });
    }
    throw new Error("beklenmeyen adres");
  });

  const izin = await instagramKodDegistir("KOD456", AYAR, getir, SIMDI);

  assert.equal(izin.erisim, "ust-seviye-uzun");
  assert.equal(
    izin.erisim_bitis,
    new Date(SIMDI.getTime() + 7200 * 1000).toISOString(),
  );
  assert.equal(izin.yenileme, null);
  assert.equal(izin.yenileme_bitis, null);
});

test("yenileme sabit simdi ile bitiş tarihi hesaplar", async () => {
  const { getir, cagrilar } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    assert.equal(
      adres.origin + adres.pathname,
      "https://graph.instagram.com/refresh_access_token",
    );
    assert.equal(adres.searchParams.get("grant_type"), "ig_refresh_token");
    assert.equal(adres.searchParams.get("access_token"), "eski-token");
    return yanit({ access_token: "yeni-token", expires_in: 3600 });
  });

  const izin = await instagramIzinYenile("eski-token", getir, SIMDI);

  assert.equal(cagrilar.length, 1);
  assert.equal(izin.erisim, "yeni-token");
  assert.equal(izin.erisim_bitis, "2026-01-01T01:00:00.000Z");
  assert.equal(izin.yenileme, null);
  assert.equal(izin.yenileme_bitis, null);
});

test("/me düz yanıtını hesap özetine çevirir", async () => {
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/me") {
      assert.ok(
        girdi.includes(
          "fields=user_id,username,name,profile_picture_url,followers_count,media_count",
        ),
      );
      assert.equal(adres.searchParams.get("access_token"), "erisim-token");
      return yanit(meVerisi());
    }
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({ data: [] });
    }
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", getir);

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

test("/me data dizili yanıtını da kabul eder", async () => {
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/me") {
      return yanit({ data: [meVerisi()] });
    }
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({ data: [] });
    }
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", getir);

  assert.equal(toplama.hesap.harici_id, "1784");
  assert.equal(toplama.hesap.kullanici_adi, "deneme");
  assert.equal(toplama.hesap.takipci, 1500);
});

test("70 gönderi iki sayfada tam olarak okunur", async () => {
  let medyaCagrisi = 0;
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/me") return yanit(meVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      medyaCagrisi++;
      const after = adres.searchParams.get("after");
      if (after === null) {
        return yanit({
          data: Array.from({ length: 50 }, (_, i) => medya(`a${i}`)),
          paging: {
            cursors: { after: "imlec-1" },
            next: "https://graph.instagram.com/sonraki",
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

  const toplama = await instagramTopla("erisim-token", getir);

  assert.equal(medyaCagrisi, 2);
  assert.equal(toplama.gonderiler.length, 70);
  assert.equal(toplama.tam, true);
});

test("100'den fazla gönderide iki sayfa sonra tam false olur", async () => {
  let medyaCagrisi = 0;
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/me") return yanit(meVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      medyaCagrisi++;
      const after = adres.searchParams.get("after");
      if (after === null) {
        return yanit({
          data: Array.from({ length: 50 }, (_, i) => medya(`a${i}`)),
          paging: {
            cursors: { after: "imlec-1" },
            next: "https://graph.instagram.com/sonraki-1",
          },
        });
      }
      if (after === "imlec-1") {
        return yanit({
          data: Array.from({ length: 50 }, (_, i) => medya(`b${i}`)),
          paging: {
            cursors: { after: "imlec-2" },
            next: "https://graph.instagram.com/sonraki-2",
          },
        });
      }
      throw new Error("üçüncü sayfa istenmemeliydi");
    }
    if (adres.pathname.endsWith("/insights")) return yanit({ data: [] });
    throw new Error("beklenmeyen adres");
  });

  const toplama = await instagramTopla("erisim-token", getir);

  assert.equal(medyaCagrisi, 2);
  assert.equal(toplama.gonderiler.length, 100);
  assert.equal(toplama.tam, false);
});

test("medya 400 dönerse caption ve media_product_type olmadan bir kez yeniden dener", async () => {
  const medyaAdresleri: string[] = [];
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/me") return yanit(meVerisi());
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

  const toplama = await instagramTopla("erisim-token", getir);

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
    if (adres.pathname === "/v27.0/me") return yanit(meVerisi());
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

  const toplama = await instagramTopla("erisim-token", getir);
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
    if (adres.pathname === "/v27.0/me") return yanit(meVerisi());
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

  const toplama = await instagramTopla("erisim-token", getir);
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
    if (adres.pathname === "/v27.0/me") return yanit(meVerisi());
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

  const toplama = await instagramTopla("erisim-token", getir);

  for (const gonderi of toplama.gonderiler) {
    assert.equal(gonderi.izlenme, null);
    assert.equal(gonderi.kaydetme, null);
    assert.equal(gonderi.paylasim, null);
  }
});

test("insights 190 kodu izin_bitti yükseltir", async () => {
  const { getir } = sahteGetir((girdi) => {
    const adres = new URL(girdi);
    if (adres.pathname === "/v27.0/me") return yanit(meVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({ data: [medya("p1")] });
    }
    if (adres.pathname === "/v27.0/p1/insights") {
      return yanit({ error: { code: 190, message: "süresi doldu" } }, 400);
    }
    throw new Error("beklenmeyen adres");
  });

  await assert.rejects(
    () => instagramTopla("erisim-token", getir),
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
    if (adres.pathname === "/v27.0/me") return yanit(meVerisi());
    if (adres.pathname === "/v27.0/1784/media") {
      return yanit({ data: [medya("p1")] });
    }
    if (adres.pathname === "/v27.0/p1/insights") {
      return yanit({ error: { code: 4, message: "kota" } }, 400);
    }
    throw new Error("beklenmeyen adres");
  });

  await assert.rejects(
    () => instagramTopla("erisim-token", getir),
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
    if (adres.pathname === "/v27.0/me") return yanit(meVerisi());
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

  const toplama = await instagramTopla("erisim-token", getir);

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
          message: `sır=${AYAR.uygulamaSirri} anahtar=${AYAR.uygulamaKimligi} https://api.instagram.com/oauth/access_token`,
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
    assert.ok(!hata.message.includes("api.instagram.com"));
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
    await instagramTopla(gizliToken, apiGetir);
    assert.fail("hata bekleniyordu");
  } catch (hata) {
    assert.ok(hata instanceof PlatformHatasi);
    assert.ok(!hata.message.includes(gizliToken));
    assert.ok(!hata.message.includes(AYAR.uygulamaSirri));
    assert.ok(!hata.message.includes("https://"));
    assert.ok(!hata.message.includes("graph.instagram.com"));
  }
});
