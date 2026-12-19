// BreakoutPro - state/scalpList.js
// The trader's own Scalper Mode list: any NSE stock, index or index option contract
// ("NIFTY-25600-CE"), added from search, removed with x. Kept on this device (localStorage).
// No fixed stock list: a new user starts with NIFTY and BANK NIFTY only.
// Rules: no backtick, no triple-equals, ASCII only.

var KEY = "bp_scalp_list";
var MAX = 30;
export var DEFAULT_LIST = ["NIFTY", "BANKNIFTY"];
var SYM = /^[A-Z][A-Z0-9&-]{0,19}$/;

export function cleanList(a){
  var out = [];
  (Array.isArray(a) ? a : []).forEach(function(x){
    var s = String(x || "").toUpperCase().trim();
    if(SYM.test(s) && out.indexOf(s) < 0 && out.length < MAX) out.push(s);
  });
  return out;
}
export function loadScalpList(){
  try{ var raw = localStorage.getItem(KEY); if(raw == null) return DEFAULT_LIST.slice(); return cleanList(JSON.parse(raw)); }catch(e){ return DEFAULT_LIST.slice(); }
}
export function saveScalpList(list){
  var l = cleanList(list);
  try{ localStorage.setItem(KEY, JSON.stringify(l)); }catch(e){}
  return l;
}
// Adds to the front (newest first); returns the new list.
export function addTo(list, sym){
  var s = String(sym || "").toUpperCase().trim();
  if(!SYM.test(s)) return list;
  return cleanList([s].concat((list || []).filter(function(x){ return x != s; })));
}
export function removeFrom(list, sym){ return (list || []).filter(function(x){ return x != sym; }); }

// Typed option: "nifty 25600 ce", "BANK NIFTY 54000 PUT" -> "NIFTY-25600-CE" / "BANKNIFTY-54000-PE", else null.
export function parseOptionText(q){
  var m = /^(NIFTY|BANK ?NIFTY|FIN ?NIFTY|SENSEX)\s*(\d{3,6})\s*(CE|PE|CALL|PUT)$/.exec(String(q || "").trim().toUpperCase());
  if(!m) return null;
  var type = m[3] == "CALL" ? "CE" : (m[3] == "PUT" ? "PE" : m[3]);
  return m[1].replace(" ", "") + "-" + Number(m[2]) + "-" + type;
}
