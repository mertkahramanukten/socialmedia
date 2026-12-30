import test from "node:test";
import assert from "node:assert/strict";
import { oneriBul } from "../js/oneriler.js";

const PLATFORMLAR = ["youtube", "tiktok", "instagram"];
const hesap = (platform) => ({ id: platform, platform });

test("izlenmeyen ve geride kalan hesap için her platformda adımlar var", () => {
  for (const tur of ["izlenmeyen", "geride"]) {
    for (const p of PLATFORMLAR) {
      const { kisa, adimlar } = oneriBul({ tur, hesap: hesap(p) });
      assert.ok(kisa.length > 10, `${tur} ${p}`);
      assert.ok(adimlar.length >= 2, `${tur} ${p}`);
    }
  }
  const { adimlar } = oneriBul({ tur: "geride", hesap: hesap("tiktok") });
  assert.match(adimlar[0], /Önerilmeye uygun değil/, "önce hesabın kısıtlı olup olmadığına bakılır");
});

test("tutan video: önce eksik platform, yoksa devamı önerilir", () => {
  const tutan = (eksik) => oneriBul({ tur: "tutan", eksik }).kisa;
  assert.equal(tutan([{ platform: "tiktok", benzer: false }]), "TikTok'ta yok, oraya da koy.");
  assert.equal(tutan([{ platform: "youtube", benzer: false }, { platform: "tiktok", benzer: true }]),
    "YouTube'da yok, oraya da koy. TikTok'ta benzer adlı bir video var, aynısıysa tıkla ve birleştir.");
  assert.match(tutan([]), /devamını çek/);
});

test("yapılacak bir şey yoksa öneri uydurulmaz", () => {
  assert.equal(oneriBul({ tur: "baglanti", hesap: hesap("tiktok") }), null);
  assert.equal(oneriBul({ tur: "izlenmeyen", duzeldi: true, hesap: hesap("tiktok") }), null);
});
