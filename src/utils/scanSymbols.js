// BreakoutPro - utils/scanSymbols.js
// One rule for the Live Scanner's "My Custom Scan" stock list, shared by the
// server (api/scanner-data.js ?symbols=) and the phone (state/customScan.js):
// NSE symbols only (A-Z, 0-9, & and -), upper case, no duplicates, at most
// CUSTOM_MAX stocks. Any cap size is allowed (large, mid or small).
// Rules: no backtick, no triple-equals, ASCII only.

export var CUSTOM_MAX = 15;

export function cleanSymbol(x){
  var s = String(x == null ? "" : x).trim().toUpperCase();
  return /^[A-Z0-9&-]{1,20}$/.test(s) ? s : null;
}

// "tcs, M&M,,bad sym" -> ["TCS", "M&M"]. Accepts a comma string or an array.
export function parseSymbols(raw){
  var list = Array.isArray(raw) ? raw : String(raw == null ? "" : raw).split(",");
  var out = [];
  for(var i = 0; i < list.length && out.length < CUSTOM_MAX; i++){
    var s = cleanSymbol(list[i]);
    if(s && out.indexOf(s) < 0) out.push(s);
  }
  return out;
}

// Adds a stock to the front of the list. Returns the same list when the
// symbol is invalid, already there, or the list is full.
export function addToList(list, sym){
  var cur = list || [];
  var s = cleanSymbol(sym);
  if(!s || cur.indexOf(s) >= 0 || cur.length >= CUSTOM_MAX) return cur;
  return [s].concat(cur);
}
export function removeFromList(list, sym){ return (list || []).filter(function(s){ return s != sym; }); }
