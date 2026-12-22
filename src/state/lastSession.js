// BreakoutPro - src/state/lastSession.js
// Dec 19 (his ask): when the market is closed (weekend, holiday, after
// hours) or a feed does not answer, Home keeps showing the LAST CLOSED NSE
// SESSION's real numbers instead of "--" or "Data unavailable".
// Every feed saves its last good answer on this device (localStorage) and
// starts from it on the next visit, then replaces it as soon as the live
// answer arrives. Only real answers are ever saved; nothing is invented.
// A saved answer older than MAX_AGE_MS (a long holiday break is ~4 days)
// is dropped.
// Rules: no backtick, no triple-equals, ASCII only.

var PREFIX = "bp_last_session_";
export var MAX_AGE_MS = 10 * 24 * 60 * 60 * 1000;

function store(){
  try{ return typeof localStorage != "undefined" ? localStorage : null; }catch(e){ return null; }
}

// Save one feed's last good answer. at: when it was fetched (ms).
export function saveLast(key, data, at){
  var ls = store();
  if(!ls || data == null) return;
  try{ ls.setItem(PREFIX + key, JSON.stringify({ at:at || Date.now(), data:data })); }catch(e){}
}

// { at, data } or null (missing, broken or too old).
export function loadLast(key, now){
  var ls = store();
  if(!ls) return null;
  try{
    var v = JSON.parse(ls.getItem(PREFIX + key) || "null");
    if(!v || v.data == null || typeof v.at != "number") return null;
    if((now != null ? now : Date.now()) - v.at > MAX_AGE_MS) return null;
    return v;
  }catch(e){ return null; }
}

function hasLtp(q){ return !!(q && typeof q.ltp == "number" && isFinite(q.ltp)); }

// Pure. next / prev: /api/market-mood-data payloads. Any index that has no
// price in next but had a real one in prev keeps prev's quote (with prev's
// own timestamp, so the ticker labels it CLOSED / LAST CONFIRMED, never
// LIVE). Returns next unchanged when nothing was missing.
// Pure. True when a /api/market-mood-data payload has a real price for at
// least one index. Dec 22: an answer without any (every index Unavailable)
// must not overwrite this device's last good copy.
export function hasIndexPrices(payload){
  if(!payload || !payload.indices) return false;
  for(var k in payload.indices){
    if(payload.indices.hasOwnProperty(k) && hasLtp(payload.indices[k])) return true;
  }
  return false;
}

export function fillMissingIndices(next, prev){
  if(!next || !next.indices || !prev || !prev.indices) return next;
  var out = null;
  for(var k in prev.indices){
    if(!prev.indices.hasOwnProperty(k)) continue;
    if(!hasLtp(next.indices[k]) && hasLtp(prev.indices[k])){
      if(!out) out = Object.assign({}, next, { indices:Object.assign({}, next.indices) });
      var fr = Object.assign({}, prev.indices[k].freshness || {}, { status:"DELAYED", statusReason:"last_session" });
      out.indices[k] = Object.assign({}, prev.indices[k], { lastSession:true, freshness:fr });
    }
  }
  return out || next;
}
