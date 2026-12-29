import assert from "node:assert/strict";
import { test } from "node:test";
import { ortam } from "../supabase/functions/_ortak/ortam.ts";

function ortamKur(degerler: Record<string, string>) {
  (globalThis as any).Deno = { env: { get: (ad: string) => degerler[ad] } };
}

test("yapıştırırken karışan satır sonu ve boşluk temizlenir", () => {
  ortamKur({ TIKTOK_ISTEMCI_ANAHTARI: "\nsbabc123", TIKTOK_ISTEMCI_SIRRI: " gizli\r\n" });
  assert.equal(ortam("TIKTOK_ISTEMCI_ANAHTARI"), "sbabc123");
  assert.equal(ortam("TIKTOK_ISTEMCI_SIRRI"), "gizli");
});

test("tanımsız ya da yalnızca boşluk olan değer boş sayılır", () => {
  ortamKur({ BOSLUK: " \n " });
  assert.equal(ortam("YOK"), "");
  assert.equal(ortam("BOSLUK"), "");
});
