import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { AppFooter, Donation, copyDonationKey, donationKey } from "../app/footer.tsx";

test("A chave pública e a imagem Pix correspondem ao par verificado do Cyclop Guardian", () => {
  const svg = readFileSync(new URL("../public/donation-pix.svg", import.meta.url));
  assert.equal(
    createHash("sha256").update(svg).digest("hex"),
    "2121249f83bafdc1972440c315618a4a89378ea499a2d9a7ac6c62166b682127",
  );
  assert.equal(donationKey, "c15b0dc5-808e-4b1b-aa90-6ff25ae1c0d9");
  const view = renderToStaticMarkup(createElement(Donation));
  assert.ok(view.includes('src="/donation-pix.svg"') && view.includes(donationKey));
  assert.match(view, /aria-label="Copiar chave Pix"/);
  assert.doesNotMatch(view, /<form|https?:\/\/(?!www.w3.org)/);
});
test("O rodapé exibe autoria e licença sem carregar uma cobrança", () => {
  for (const login of [true, false]) {
    const view = renderToStaticMarkup(createElement(AppFooter, { login }));
    assert.ok(view.includes("https://raphael-laurentino.netlify.app/#home"));
    assert.match(view, /Licença MIT/);
    assert.match(view, /Apoiar o projeto com Pix/);
    assert.ok(!view.includes(donationKey));
  }
});
test("A cópia envia só a chave e avisa quando o navegador recusa", async () => {
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writes = [];
  try {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value) => {
          writes.push(value);
        },
      },
    });
    await copyDonationKey();
    assert.deepEqual(writes, [donationKey]);
    navigator.clipboard.writeText = async () => {
      throw new Error("negado");
    };
    await assert.rejects(copyDonationKey(), /negado/);
  } finally {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else delete navigator.clipboard;
  }
});
