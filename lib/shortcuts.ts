export type Shortcut = "search"|"new"|"help"|number;
export function shortcut(event:Pick<KeyboardEvent,"key"|"altKey"|"ctrlKey"|"metaKey"|"shiftKey"|"repeat"|"isComposing">, editing:boolean):Shortcut|null {
  if(editing||event.repeat||event.isComposing||!event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return null;
  const k=event.key.toLowerCase();
  if(k==="b")return "search";if(k==="n")return "new";if(k==="h")return "help";
  if(/^[1-5]$/.test(k))return Number(k)-1;
  return null;
}
