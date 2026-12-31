import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isNewYearGreetingActive, newYearStart, newYearEnd } from "../app/new-year.tsx";

test("Feliz 2027 começa em 31 de dezembro e some à meia-noite de 8 de janeiro em Brasília", () => {
  assert.equal(newYearStart, Date.parse("2026-12-31T03:00:00Z"));
  assert.equal(newYearEnd, Date.parse("2027-01-08T03:00:00Z"));
  assert.equal(isNewYearGreetingActive(newYearStart - 1), false);
  assert.equal(isNewYearGreetingActive(newYearStart), true);
  assert.equal(isNewYearGreetingActive(Date.parse("2027-01-07T23:59:59-03:00")), true);
  assert.equal(isNewYearGreetingActive(newYearEnd - 1), true);
  assert.equal(isNewYearGreetingActive(newYearEnd), false);
  assert.equal(isNewYearGreetingActive(Date.parse("2028-01-01T03:00:00Z")), false);
});

test("A mensagem decorativa respeita o movimento reduzido, a pausa e o formulário de acesso", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /\.lockScreenCenter:not\(:has\(\.signInForm\)\) \.newYearGreeting \{ display: none; \}/);
  assert.match(css, /prefers-reduced-motion: no-preference\)[\s\S]*?newYearTwinkle/);
  assert.match(css, /\.lockScreen\[data-paused="true"\] :is\(\.newYearSpark svg, \.newYearConfetti i\) \{ animation-play-state: paused; \}/);
});
