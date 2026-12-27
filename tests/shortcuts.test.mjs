import test from "node:test";
import assert from "node:assert/strict";
import {shortcut} from "../lib/shortcuts.ts";
test("Atalhos não alteram campos de edição nem interceptam atalhos do navegador",()=>{
 const event={key:"b",altKey:true,ctrlKey:false,metaKey:false,shiftKey:false,repeat:false,isComposing:false};
 assert.equal(shortcut(event,false),"search");assert.equal(shortcut(event,true),null);
 assert.equal(shortcut({...event,key:"5"},false),4);assert.equal(shortcut({...event,ctrlKey:true},false),null);assert.equal(shortcut({...event,repeat:true},false),null);
});
