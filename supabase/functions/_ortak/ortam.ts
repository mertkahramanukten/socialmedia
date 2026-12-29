declare const Deno: { env: { get(ad: string): string | undefined } };

/** Gizli değeri okur. Panele yapıştırırken başa ya da sona karışan boşluğu ve satır sonunu atar. */
export const ortam = (ad: string): string => (Deno.env.get(ad) ?? "").trim();
