import test from "node:test";
import assert from "node:assert/strict";
import { dikkatListesi, haftaninEnCoklari, kisaAd, videoAdi, videolaraAyir, videoSuz } from "../js/videolar.js";

const SIMDI = Date.parse("2026-12-29T20:00:00Z");
const once = (gun, saat = 0) => new Date(SIMDI - (gun * 24 + saat) * 3_600_000).toISOString();
let sira = 0;
const gonderi = (platform, baslik, yayin_tarihi, ek = {}) => ({
  id: `g${++sira}`, hesap_id: `${ek.marka_id === undefined ? "m1" : ek.marka_id}-${platform}`, marka_id: "m1", platform, baslik, yayin_tarihi,
  izlenme: 10, izlenme_artis: null, begeni: 1, yorum: 0, paylasim: null, grup: null, ...ek,
});
const kumeler = (gonderiler) => videolaraAyir(gonderiler).map((v) => v.gonderiler.map((g) => g.id).sort().join("+")).sort();

test("aynı başlık günler sonra atılsa da tek videodur", () => {
  const yt = gonderi("youtube", "Kiler duvarını örüp üstte iki parmaklık delik bıraktılar | Bölüm 2", once(9));
  const ig = gonderi("instagram", "Kiler duvarını örüp üstte iki parmaklık delik bıraktılar.\n\n1974 kışında… #köy", once(4));
  const tt = gonderi("tiktok", "Kiler duvarını örüp üstte iki parmaklık delik bıraktılar. 1974 kışında… #köy", once(4));
  assert.deepEqual(kumeler([tt, yt, ig]), [[yt.id, ig.id, tt.id].sort().join("+")]);
  const [video] = videolaraAyir([tt, yt, ig]);
  assert.equal(video.baslik, "Kiler duvarını örüp üstte iki parmaklık delik bıraktılar");
  assert.equal(video.izlenme, 30);
  assert.equal(video.paylasim, null, "alınamayan sayı sıfır olmaz");
  assert.equal(video.yayin_tarihi, ig.yayin_tarihi);
  assert.deepEqual(video.gonderiler.map((g) => g.platform), ["youtube", "tiktok", "instagram"]);
});

test("aynı dakikada atılan başka video eşleşmez", () => {
  const yt = gonderi("youtube", "Evden kaçtılar ama ateş onlarla birlikte geldi", once(1));
  const tt = gonderi("tiktok", "Elektriği olmayan mahallede neden elektrik kontağı yazdılar? Jandarma tutanağı…", once(1));
  assert.equal(kumeler([yt, tt]).length, 2);
});

test("başı aynı, sonu farklı başlıklar karışmaz", () => {
  const ig1 = gonderi("instagram", "Every miss becomes another wall. Can it escape?", once(1));
  const ig2 = gonderi("instagram", "Every miss becomes another obstacle. Can it escape?", once(8));
  const tt2 = gonderi("tiktok", "Every miss becomes another obstacle. Can it escape? #ball", once(8));
  assert.deepEqual(kumeler([ig1, ig2, tt2]), [ig1.id, [ig2.id, tt2.id].sort().join("+")].sort());
});

test("başlık farklıysa aynı gün geçen ortak cümle yeter, başka gün yetmez", () => {
  const ig = gonderi("instagram", "Can you spot the robot?\n\n9 bots. Then 16. Then 25.", once(2));
  const tt = gonderi("tiktok", "9 bots. Then 16. Then 25. How many did you catch?", once(2, 1));
  assert.equal(kumeler([ig, tt]).length, 1);
  assert.equal(kumeler([ig, { ...tt, yayin_tarihi: once(4) }]).length, 2);
});

test("bir videoda her hesaptan tek gönderi olur; markasız ve başka markalı gönderi eşleşmez", () => {
  const a = gonderi("instagram", "Sword or axe? Pick your side now", once(3));
  const b = gonderi("tiktok", "Sword or axe? Pick your side now", once(3));
  const tekrar = gonderi("tiktok", "Sword or axe? Pick your side now", once(6));
  assert.deepEqual(kumeler([a, tekrar, b]), [[a.id, b.id].sort().join("+"), tekrar.id].sort());
  assert.equal(kumeler([a, { ...b, marka_id: "m2" }]).length, 2);
  assert.equal(kumeler([{ ...a, marka_id: null }, { ...b, marka_id: null }]).length, 2);
});

test("elle yapılan birleştirme ve ayırma metinden önce gelir", () => {
  const a = gonderi("instagram", "Sword or axe? Pick your side now", once(3));
  const b = gonderi("tiktok", "Sword or axe? Pick your side now", once(3));
  const c = gonderi("youtube", "Bambaşka bir başlık", once(20));
  assert.equal(kumeler([{ ...a, grup: "x" }, { ...b, grup: "y" }]).length, 2);
  assert.equal(kumeler([{ ...a, grup: "x" }, { ...c, grup: "x" }]).length, 1);
  assert.equal(kumeler([{ ...a, grup: "x" }, { ...c, grup: "x" }, b]).length, 1, "sonradan gelen gönderi elle kurulan videoya katılır");
});

test("boş başlıklı ve tarihsiz gönderi tek başına kalır", () => {
  assert.equal(kumeler([gonderi("instagram", "", once(1)), gonderi("tiktok", "#keşfet", once(1)), gonderi("youtube", null, null)]).length, 3);
});

test("videoSuz platform seçilince yalnızca o platformu sayar", () => {
  const yt = gonderi("youtube", "Aynı uzun başlık burada duruyor", once(2), { izlenme: 5 });
  const ig = gonderi("instagram", "Aynı uzun başlık burada duruyor", once(2), { izlenme: 900 });
  const tek = gonderi("youtube", "Yalnız video", once(1), { izlenme: 50 });
  const videolar = videolaraAyir([yt, ig, tek]);
  assert.deepEqual(videoSuz(videolar, { sirala: "izlenme" }).map((v) => v.izlenme), [905, 50]);
  assert.deepEqual(videoSuz(videolar, { sirala: "izlenme", platform: "youtube" }).map((v) => v.izlenme), [50, 5]);
  assert.equal(videoSuz(videolar, { platform: "instagram" })[0].baslik, videolar.find((v) => v.gonderiler.length === 2).baslik, "platform değişince video adı değişmez");
  assert.equal(videoSuz(videolar, { arama: "YALNIZ" }).length, 1);
  assert.equal(videoSuz(videolar, { markaId: "yok" }).length, 0);
});

test("video adı ve kısa ad", () => {
  assert.equal(videoAdi("Can you spot it? | Odd Bot 001"), "Can you spot it?");
  assert.equal(videoAdi("\n\nİlk satır #etiket\nikinci"), "İlk satır");
  assert.equal(videoAdi(null), "");
  assert.equal(kisaAd("WHO WILL WIN? Comment your color"), "WHO WILL WIN?");
  assert.equal(kisaAd("480 vs 1. Would you bet on the crowd? Yes"), "480 vs 1. Would you bet on the crowd?");
  assert.equal(kisaAd("İki taş daha kaldı... Bizim ömrümüz yeter."), "İki taş daha kaldı");
  assert.ok(kisaAd("uzun ".repeat(40)).length <= 61);
});

const hesap = (platform, ek = {}) => ({ id: `m1-${platform}`, marka_id: "m1", platform, hata_mesaji: null, ...ek });
const seri = (platform, izlenmeler, ek = (i) => ({ yayin_tarihi: once(i + 2) })) =>
  izlenmeler.map((izlenme, i) => gonderi(platform, `${platform} ${i} ayrı video başlığı`, null, { izlenme, ...ek(i) }));

test("Dikkat: normalinin katı izlenen video, aynı video iki hesapta tek madde", () => {
  const ayni = (platform, izlenme) => gonderi(platform, "Tutan videonun uzun başlığı budur", once(3), { izlenme });
  const videolar = videolaraAyir([
    ...seri("instagram", [100, 120, 80, 100, 90]), ayni("instagram", 2000),
    ...seri("youtube", [50, 40, 60, 50, 50]), ayni("youtube", 600),
  ]);
  const [madde, ...kalan] = dikkatListesi([hesap("youtube"), hesap("instagram")], videolar, SIMDI);
  assert.equal(kalan.length, 0);
  assert.equal(madde.tur, "tutan");
  assert.deepEqual(madde.sonuclar.map((s) => [s.hesap.platform, s.izlenme, s.normal, s.kat]), [["instagram", 2000, 100, 20], ["youtube", 600, 50, 12]]);
});

test("Dikkat: az veri, küçük sayı ve eski video için bir şey denmez", () => {
  assert.deepEqual(dikkatListesi([hesap("instagram")], videolaraAyir(seri("instagram", [100, 100, 9000])), SIMDI), []);
  assert.deepEqual(dikkatListesi([hesap("instagram")], videolaraAyir(seri("instagram", [10, 10, 10, 10, 10, 400])), SIMDI), []);
  assert.deepEqual(dikkatListesi([hesap("instagram")], videolaraAyir(seri("instagram", [100, 100, 100, 100, 100, 9000], (i) => ({ yayin_tarihi: once(20 + i) }))), SIMDI), []);
});

test("Dikkat: izlenmeyen hesap, toparlayan hesap ve bağlantı sorunu", () => {
  const izle = (sayilar, ek) => dikkatListesi([hesap("tiktok")], videolaraAyir(seri("tiktok", sayilar, ek)), SIMDI);
  const [bos] = izle([0, 0, 1, 0]);
  assert.deepEqual([bos.tur, bos.sayi, bos.toplam, bos.duzeldi], ["izlenmeyen", 4, 4, false]);
  const [toparlayan] = izle([90, 80, 95, 1, 0, 2]);
  assert.deepEqual([toparlayan.sayi, toparlayan.toplam, toparlayan.duzeldi], [3, 6, true]);
  assert.equal(toparlayan.sonBos, once(5));
  assert.deepEqual(izle([0, 0, 0], (i) => ({ yayin_tarihi: once(0, i + 1) })), [], "ilk gün izlenmiyor denmez");
  assert.deepEqual(izle([null, null, null]), [], "alınamayan sayı sıfır sayılmaz");
  assert.equal(dikkatListesi([hesap("tiktok", { hata_mesaji: "İzin bitti." })], [], SIMDI)[0].tur, "baglanti");
});

test("Dikkat: tutan videonun konmadığı platform söylenir, uzun YouTube videosu için söylenmez", () => {
  const hesaplar = [hesap("instagram"), hesap("youtube"), { ...hesap("tiktok"), marka_id: "m2" }];
  const tutanlar = (liste) => dikkatListesi(hesaplar, videolaraAyir(liste), SIMDI).filter((m) => m.tur === "tutan");
  const tek = (platform, ek) => [...seri(platform, [100, 120, 80, 100, 90]), gonderi(platform, "Tek platformda tutan video", once(3), { izlenme: 5000, ...ek })];
  assert.deepEqual(tutanlar(tek("instagram"))[0].eksik, [{ platform: "youtube", benzer: false }], "başka markanın TikTok hesabı sayılmaz");
  const benzeri = gonderi("youtube", "Tek platformda tutan başka başlık", once(1));
  assert.deepEqual(tutanlar([...tek("instagram"), benzeri])[0].eksik, [{ platform: "youtube", benzer: true }]);
  assert.deepEqual(tutanlar(tek("youtube", { tur: "video" }))[0].eksik, []);
});

test("Dikkat: öbürlerinden çok izlenen içerik türü", () => {
  const tarz = (basliklar, ek) => dikkatListesi([hesap("youtube")], videolaraAyir(basliklar.map(([baslik, izlenme], i) =>
    gonderi("youtube", baslik, once(i + 2), { izlenme, ...ek?.(i) }))), SIMDI).find((m) => m.tur === "tarz");
  const duz = [["Eski ev", 40], ["Kapalı kapı", 60], ["Uzun gece", 50], ["Boş oda", 45]];
  const seriler = [["Kort günü 🎾", 300], ["Babamın topu 🎾", 500], ["Son maç 🎾", 400], ["Eski raket 🎾", 350]];
  const bulunan = tarz([...duz, ...seriler]);
  assert.deepEqual([bulunan.tarz, bulunan.emoji, bulunan.liste.length, bulunan.normal, bulunan.kalan, bulunan.digeri], ["emoji", "🎾", 4, 375, 4, 48]);
  assert.equal(bulunan.liste[0].g.izlenme, 500, "en çok izlenen önde");
  assert.equal(tarz([...duz, ["Red vs blue", 900], ["Who will win", 800], ["Sword or axe", 700], ["Pick a color", 950]]).tarz, "taraf");
  assert.equal(tarz([...duz, ...seriler.slice(1)]), undefined, "üç videodan sonuç çıkarılmaz");
  assert.equal(tarz([...duz, ["Bir 🎾", 9000], ["İki 🎾", 30], ["Üç 🎾", 35], ["Dört 🎾", 20]]), undefined, "tek patlayan video türü tutmuş göstermez");
  assert.equal(tarz([...duz.map(([b]) => [b, 0]), ...seriler]), undefined, "hiç dağıtılmamış videolarla karşılaştırılmaz");
  assert.equal(tarz([...duz, ...seriler], (i) => ({ yayin_tarihi: once(i + 31) })), undefined, "bir aydan eskisine bakılmaz");
});

test("Dikkat: aynı videolar markanın başka hesabında kat kat izleniyorsa geride kalan hesap söylenir", () => {
  const hesaplar = [hesap("tiktok"), hesap("instagram")];
  const cift = (i, tiktok, instagram, gun = i + 2) => [
    gonderi("tiktok", `Video ${i} aynı başlık`, once(gun), { izlenme: tiktok }),
    gonderi("instagram", `Video ${i} aynı başlık`, once(gun), { izlenme: instagram })];
  const gerideler = (gonderiler) => dikkatListesi(hesaplar, videolaraAyir(gonderiler), SIMDI).filter((m) => m.tur === "geride");
  const dort = [cift(1, 95, 3000), cift(2, 75, 2800), cift(3, 101, 7300), cift(4, 85, 8000)].flat();

  const [madde, ...baska] = gerideler(dort);
  assert.equal(baska.length, 0, "öne geçen hesap için bir şey denmez");
  assert.equal(madde.hesap.id, "m1-tiktok");
  assert.equal(madde.diger.id, "m1-instagram");
  assert.deepEqual([madde.normal, madde.digeri], [90, 5150]);
  assert.deepEqual(madde.liste.map((o) => [o.kendi, o.digeri]), [[85, 8000], [101, 7300], [95, 3000], [75, 2800]]);

  assert.equal(gerideler(dort.slice(0, 6)).length, 0, "üç video az veridir");
  assert.equal(gerideler([...dort.slice(0, 6), ...cift(4, 85, 8000, 0.5)]).length, 0, "ilk günkü sayı oturmamıştır");
  assert.equal(gerideler([...dort.slice(0, 6), ...cift(4, 85, 8000, 40)]).length, 0, "eski video bugünü anlatmaz");
  assert.equal(gerideler([...dort.slice(0, 6), ...cift(4, 0, 8000)]).length, 0, "hiç dağıtılmayan video burada sayılmaz");
  assert.equal(gerideler(dort.map((g) => (g.platform === "tiktok" ? { ...g, izlenme: g.izlenme * 20 } : g))).length, 0, "beş kattan az fark olağandır");
  assert.equal(gerideler(dort.map((g) => ({ ...g, izlenme: Math.round(g.izlenme / 20) }))).length, 0, "küçük sayıların katı bir şey anlatmaz");
});

test("Dikkat: hiç izlenmeyen hesap ayrıca geride diye yazılmaz", () => {
  const hesaplar = [hesap("tiktok"), hesap("instagram")];
  const gonderiler = [0, 0, 0, 0, 90, 90, 90, 90].flatMap((izlenme, i) => [
    gonderi("tiktok", `Video ${i} aynı başlık`, once(i < 4 ? 2 : 6, i), { izlenme }),
    gonderi("instagram", `Video ${i} aynı başlık`, once(i < 4 ? 2 : 6, i), { izlenme: 5000 })]);
  const turler = dikkatListesi(hesaplar, videolaraAyir(gonderiler), SIMDI).map((m) => m.tur);
  assert.deepEqual(turler, ["izlenmeyen"]);
});

test("haftanın en çok izlenenleri platform platform sıralanır", () => {
  const videolar = videolaraAyir([
    ...seri("youtube", [10, 70, 0, null, 30, 20, 60, 50], (i) => ({ yayin_tarihi: once(i < 7 ? i : 8) })),
    gonderi("instagram", "Bu haftanın tek reel'i", once(1), { izlenme: 5 }),
  ]);
  const [yt, tt, ig, ...kalan] = haftaninEnCoklari([hesap("youtube"), hesap("instagram"), hesap("tiktok")], videolar, SIMDI, 3);
  assert.equal(kalan.length, 0);
  assert.deepEqual([yt.platform, yt.sayi, yt.izlenme, yt.liste.map(({ g }) => g.izlenme)], ["youtube", 7, 190, [70, 60, 30]]);
  assert.deepEqual([tt.platform, tt.sayi, tt.liste], ["tiktok", 0, []]);
  assert.equal(ig.liste[0].video.baslik, "Bu haftanın tek reel'i");
  assert.deepEqual(haftaninEnCoklari([hesap("youtube")], videolar, SIMDI).map((p) => p.platform), ["youtube"], "hesabı olmayan platform yazılmaz");
});
