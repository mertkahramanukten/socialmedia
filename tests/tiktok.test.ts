import test from "node:test";
import assert from "node:assert/strict";
import {
  TIKTOK_KAPSAM,
  tiktokIzinAdresi,
  tiktokKodDegistir,
  tiktokIzinYenile,
  tiktokTopla,
} from "../supabase/functions/_ortak/tiktok.ts";
import { PlatformHatasi } from "../supabase/functions/_ortak/turler.ts";

const AYAR = {
  istemciAnahtari: "musteri-anahtari",
  istemciSirri: "cok-gizli-sir",
  donusAdresi: "https://panel.example/callback",
};

function yanit(govde: unknown, durum = 200): Response {
  return new Response(JSON.stringify(govde), {
    status: durum,
    headers: { "Content-Type": "application/json" },
  });
}

function sahteGetir(
  sira: Array<Response | ((girdi: string, ayar?: RequestInit) => Response)>,
) {
  const cagrilar: Array<{ girdi: string; ayar?: RequestInit }> = [];
  const getir = async (girdi: string, ayar?: RequestInit) => {
    cagrilar.push({ girdi, ayar });
    const sonraki = sira.shift();
    if (!sonraki) throw new Error("beklenmedik istek");
    return typeof sonraki === "function" ? sonraki(girdi, ayar) : sonraki;
  };
  return { getir, cagrilar };
}

function govdeParametreleri(ayar?: RequestInit): URLSearchParams {
  return new URLSearchParams(String(ayar?.body ?? ""));
}

test("izin adresi bütün parametreleri taşır", () => {
  const adres = new URL(tiktokIzinAdresi(AYAR, "durum-123"));
  assert.equal(adres.origin + adres.pathname, "https://www.tiktok.com/v2/auth/authorize/");
  assert.equal(adres.searchParams.get("client_key"), AYAR.istemciAnahtari);
  assert.equal(adres.searchParams.get("scope"), TIKTOK_KAPSAM);
  assert.equal(adres.searchParams.get("redirect_uri"), AYAR.donusAdresi);
  assert.equal(adres.searchParams.get("state"), "durum-123");
  assert.equal(adres.searchParams.get("response_type"), "code");
  assert.equal(adres.searchParams.get("disable_auto_auth"), "1");
  assert.equal([...adres.searchParams.keys()].length, 6);
});

test("kod değişimi form gövdesini ve bitiş tarihlerini doğru kurar", async () => {
  const simdi = new Date("2026-01-01T00:00:00.000Z");
  const { getir, cagrilar } = sahteGetir([
    yanit({
      access_token: "yeni-erisim",
      expires_in: 3600,
      refresh_token: "yeni-yenileme",
      refresh_expires_in: 86400,
    }),
  ]);

  const izin = await tiktokKodDegistir("koddan-gelen", AYAR, getir, simdi);

  assert.equal(cagrilar.length, 1);
  assert.equal(cagrilar[0].girdi, "https://open.tiktokapis.com/v2/oauth/token/");
  assert.equal(cagrilar[0].ayar?.method, "POST");
  assert.equal(cagrilar[0].ayar?.headers?.["Content-Type"], "application/x-www-form-urlencoded");
  const govde = govdeParametreleri(cagrilar[0].ayar);
  assert.equal(govde.get("grant_type"), "authorization_code");
  assert.equal(govde.get("code"), "koddan-gelen");
  assert.equal(govde.get("redirect_uri"), AYAR.donusAdresi);
  assert.equal(govde.get("client_key"), AYAR.istemciAnahtari);
  assert.equal(govde.get("client_secret"), AYAR.istemciSirri);

  assert.equal(izin.erisim, "yeni-erisim");
  assert.equal(izin.erisim_bitis, "2026-01-01T01:00:00.000Z");
  assert.equal(izin.yenileme, "yeni-yenileme");
  assert.equal(izin.yenileme_bitis, "2026-01-02T00:00:00.000Z");
});

test("yenilemede dönen yeni yenileme izni döndürülür", async () => {
  const simdi = new Date("2026-05-10T12:00:00.000Z");
  const { getir, cagrilar } = sahteGetir([
    yanit({
      access_token: "erisim-2",
      expires_in: 7200,
      refresh_token: "yenileme-2",
      refresh_expires_in: 172800,
    }),
  ]);

  const izin = await tiktokIzinYenile("yenileme-1", AYAR, getir, simdi);

  const govde = govdeParametreleri(cagrilar[0].ayar);
  assert.equal(govde.get("grant_type"), "refresh_token");
  assert.equal(govde.get("refresh_token"), "yenileme-1");
  assert.equal(govde.get("client_key"), AYAR.istemciAnahtari);
  assert.equal(govde.get("client_secret"), AYAR.istemciSirri);
  assert.equal(izin.erisim, "erisim-2");
  assert.equal(izin.yenileme, "yenileme-2");
  assert.equal(izin.erisim_bitis, "2026-05-10T14:00:00.000Z");
  assert.equal(izin.yenileme_bitis, "2026-05-12T12:00:00.000Z");
});

test("HTTP 200 ile gelen invalid_grant izin_bitti olur", async () => {
  const { getir } = sahteGetir([
    yanit({ error: "invalid_grant", error_description: "kod süresi doldu" }, 200),
  ]);
  await assert.rejects(
    () => tiktokKodDegistir("eski-kod", AYAR, getir),
    (hata: unknown) => {
      assert.ok(hata instanceof PlatformHatasi);
      assert.equal(hata.kod, "izin_bitti");
      return true;
    },
  );
});

function kullaniciYaniti(ekstra: Record<string, unknown> = {}): Response {
  return yanit({
    data: {
      user: {
        open_id: "tt-1",
        avatar_url: "https://cdn.example/a.jpg",
        display_name: "Görünen",
        username: "kullanici",
        profile_deep_link: "https://www.tiktok.com/@kullanici",
        follower_count: 1200,
        likes_count: 34000,
        video_count: 45,
      },
    },
    ...ekstra,
  });
}

function video(n: number, ekstra: Record<string, unknown> = {}) {
  return {
    id: `v-${n}`,
    create_time: 1700000000 + n,
    cover_image_url: `https://cdn.example/${n}.jpg`,
    share_url: `https://www.tiktok.com/@kullanici/video/${n}`,
    video_description: `açıklama ${n}`,
    title: "",
    duration: 15,
    like_count: 10 + n,
    comment_count: 2,
    share_count: 1,
    view_count: 100 + n,
    ...ekstra,
  };
}

test("45 video imleçle sayfalanır", async () => {
  const ilkYirmi = Array.from({ length: 20 }, (_, i) => video(i + 1));
  const ikinciYirmi = Array.from({ length: 20 }, (_, i) => video(i + 21));
  const sonBes = Array.from({ length: 5 }, (_, i) => video(i + 41));
  const { getir, cagrilar } = sahteGetir([
    kullaniciYaniti(),
    yanit({ data: { videos: ilkYirmi, cursor: 1767000000002, has_more: true } }),
    yanit({ data: { videos: ikinciYirmi, cursor: 1767000000003, has_more: true } }),
    yanit({ data: { videos: sonBes, cursor: 1767000000004, has_more: false } }),
  ]);

  const toplama = await tiktokTopla("erisim-1", getir);

  assert.equal(toplama.gonderiler.length, 45);
  assert.equal(toplama.tam, true);
  assert.equal(toplama.gonderiler[0].harici_id, "v-1");
  assert.equal(toplama.gonderiler[44].harici_id, "v-45");
  assert.equal(cagrilar.length, 4);
  assert.match(cagrilar[0].girdi, /\/v2\/user\/info\/\?fields=open_id/);
  assert.match(cagrilar[1].girdi, /\/v2\/video\/list\/\?fields=id,create_time/);
  const govdeler = cagrilar.slice(1).map((c) => JSON.parse(String(c.ayar?.body)));
  assert.deepEqual(govdeler[0], { max_count: 20 });
  assert.deepEqual(govdeler[1], { max_count: 20, cursor: 1767000000002 });
  assert.deepEqual(govdeler[2], { max_count: 20, cursor: 1767000000003 });
});

test("imleç değişmezse döngü durur ve tam false olur", async () => {
  const { getir, cagrilar } = sahteGetir([
    kullaniciYaniti(),
    yanit({ data: { videos: [video(1)], cursor: 1767000000000, has_more: true } }),
    yanit({ data: { videos: [video(2)], cursor: 1767000000000, has_more: true } }),
  ]);

  const toplama = await tiktokTopla("erisim-1", getir);

  assert.equal(toplama.gonderiler.length, 2);
  assert.equal(toplama.tam, false);
  assert.equal(cagrilar.length, 3);
});

test("eksik view_count null olur ve alanlar eşlenir", async () => {
  const eksikVideo = video(7, { view_count: undefined, title: "Başlık" });
  const { getir } = sahteGetir([
    kullaniciYaniti({ error: { code: "ok", message: "" } }),
    yanit({
      data: { videos: [eksikVideo], cursor: "", has_more: false },
      error: { code: "ok", message: "" },
    }),
  ]);

  const toplama = await tiktokTopla("erisim-1", getir);
  const g = toplama.gonderiler[0];

  assert.equal(g.izlenme, null);
  assert.equal(g.kaydetme, null);
  assert.equal(g.tur, "video");
  assert.equal(g.baslik, "Başlık");
  assert.equal(g.yayin_tarihi, new Date((1700000000 + 7) * 1000).toISOString());
  assert.equal(toplama.hesap.harici_id, "tt-1");
  assert.equal(toplama.hesap.takipci, 1200);
  assert.equal(toplama.hesap.toplam_begeni, 34000);
  assert.equal(toplama.hesap.toplam_izlenme, null);
});

test("başlık boşsa video_description kullanılır", async () => {
  const { getir } = sahteGetir([
    kullaniciYaniti(),
    yanit({
      data: {
        videos: [video(9, { title: "", video_description: "açıklamadan başlık" })],
        has_more: false,
      },
    }),
  ]);
  const toplama = await tiktokTopla("erisim-1", getir);
  assert.equal(toplama.gonderiler[0].baslik, "açıklamadan başlık");
  assert.equal(toplama.gonderiler[0].izlenme, 109);
});

test("access_token_invalid izin_bitti olur", async () => {
  const { getir } = sahteGetir([
    yanit({
      error: { code: "access_token_invalid", message: "geçersiz" },
    }),
  ]);
  await assert.rejects(
    () => tiktokTopla("gizli-erisim", getir),
    (hata: unknown) => {
      assert.ok(hata instanceof PlatformHatasi);
      assert.equal(hata.kod, "izin_bitti");
      return true;
    },
  );
});

test("rate_limit_exceeded kota olur", async () => {
  const { getir } = sahteGetir([
    kullaniciYaniti(),
    yanit({
      data: { videos: [], has_more: false },
      error: { code: "rate_limit_exceeded", message: "çok istek" },
    }),
  ]);
  await assert.rejects(
    () => tiktokTopla("erisim-1", getir),
    (hata: unknown) => {
      assert.ok(hata instanceof PlatformHatasi);
      assert.equal(hata.kod, "kota");
      return true;
    },
  );
});

test("hata mesajında izin, sır veya tam adres geçmez", async () => {
  const tokenIstemcisi = sahteGetir([
    yanit({
      error: "invalid_grant",
      error_description: `sır=${AYAR.istemciSirri} anahtar=${AYAR.istemciAnahtari}`,
    }),
  ]);
  try {
    await tiktokKodDegistir("koddan-gelen", AYAR, tokenIstemcisi.getir);
    assert.fail("hata bekleniyordu");
  } catch (hata) {
    assert.ok(hata instanceof PlatformHatasi);
    assert.ok(!hata.message.includes(AYAR.istemciSirri));
    assert.ok(!hata.message.includes(AYAR.istemciAnahtari));
    assert.ok(!hata.message.includes("koddan-gelen"));
    assert.ok(!hata.message.includes("https://"));
    assert.ok(!hata.message.includes("open.tiktokapis.com"));
  }

  const apiIstemcisi = sahteGetir([
    yanit({
      error: {
        code: "access_token_invalid",
        message: `Bearer gizli-erisim ${AYAR.istemciSirri}`,
      },
    }),
  ]);
  try {
    await tiktokTopla("gizli-erisim", apiIstemcisi.getir);
    assert.fail("hata bekleniyordu");
  } catch (hata) {
    assert.ok(hata instanceof PlatformHatasi);
    assert.ok(!hata.message.includes("gizli-erisim"));
    assert.ok(!hata.message.includes(AYAR.istemciSirri));
    assert.ok(!hata.message.includes("https://"));
    assert.ok(!hata.message.includes("open.tiktokapis.com"));
  }
});

