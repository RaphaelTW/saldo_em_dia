import {test} from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {Privacy} from "../app/privacy.tsx";
test("A seleção de backup usa botão Puppertino e seletor JSON nativo, sem enviar arquivo automaticamente",()=>{
 const html=renderToStaticMarkup(createElement(Privacy,{account:{state:"open"},call:()=>{throw new Error("Não deve chamar a API ao renderizar");}}));
 assert.match(html,/<input type="file" accept=".json,application\/json" hidden=""/);
 assert.match(html,/<button type="button" class="p-button p-button-touch btn p-button-primary primary [^"]*"[^>]*>.*Escolher arquivo<\/button>/);
 assert.match(html,/Confira os dados antes de confirmar a restauração/);
 assert.doesNotMatch(html,/Histórico financeiro/);
});
