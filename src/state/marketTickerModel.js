// BreakoutPro - src/state/marketTickerModel.js
// Pure model for the top Market Ticker. Input is the payload the app ALREADY loads from
// /api/market-mood-data (useMarketMood). No fetching, no new provider, no invented values.
// Every state label is derived from the server freshness block plus the client clock,
// so cached or old data can never be shown as live.
// States: live, delayed, lastconfirmed, closed, unavailable, loading.
// GIFT NIFTY comes from opts.gift (/api/market?action=giftnifty: NSE IX quote, never NIFTY spot).
// Without it the item stays unavailable and the strip says "No feed" (never a number).
// CRUDE OIL is WTI crude futures (Yahoo CL=F) from the payload's "global" group, in US dollars.
// Rules: no backtick, no triple-equals, ASCII only.

export var TICKER_ITEMS = [
  { key:"NIFTY",     label:"NIFTY 50",   route:"markets",    kind:"index" },
  { key:"BANKNIFTY", label:"BANK NIFTY", route:"markets",    kind:"index" },
  { key:"SENSEX",    label:"SENSEX",     route:"markets",    kind:"index" },
  { key:"GIFT",      label:"GIFT NIFTY", route:null,         kind:"none"  },
  { key:"CRUDE",     label:"CRUDE OIL",  route:"marketmood", kind:"global" },
  { key:"VIX",       label:"INDIA VIX",  route:"marketmood", kind:"vix"   }
];

var LIVE_MAX_S = 90;
var DELAYED_MAX_S = 900;
var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function p2(n){ return n < 10 ? "0" + n : String(n); }

// "15:30" for today (IST) or "23 Oct 15:30" for an earlier day. Null when no timestamp.
export function istStamp(ms, now){
  if(ms == null || !isFinite(ms)) return null;
  var d = new Date(ms + 19800000), n = new Date((now != null ? now : Date.now()) + 19800000);
  var hm = p2(d.getUTCHours()) + ":" + p2(d.getUTCMinutes());
  var same = d.getUTCFullYear() == n.getUTCFullYear() && d.getUTCMonth() == n.getUTCMonth() && d.getUTCDate() == n.getUTCDate();
  return same ? hm : d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + hm;
}

function isNum(v){ return typeof v == "number" && isFinite(v); }

// How the ticker may describe a quote. session is the server session at generation time.
export function stateOf(ageSec, session, networkStatus){
  var sessionOpen = session == "OPEN" || session == "PRE_OPEN";
  var sessionClosed = session == "WEEKEND" || session == "CLOSED" || session == "POST_CLOSE";
  if(ageSec == null) return "unavailable";
  if(sessionClosed) return "closed";
  if(!sessionOpen) return "lastconfirmed";
  if(networkStatus == "OFFLINE" || networkStatus == "STALE") return "lastconfirmed";
  if(ageSec <= LIVE_MAX_S && (networkStatus == "LIVE" || networkStatus == null)) return "live";
  if(ageSec <= DELAYED_MAX_S) return "delayed";
  return "lastconfirmed";
}

// opts: { now, networkStatus, loadFailed }. loadFailed (hook status error/offline with no data) turns "loading" into unavailable. Always returns one entry per TICKER_ITEMS, same order, so the
// strip never changes size when data arrives. data == null means not loaded yet.
export function buildTickerItems(data, opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var net = opts.networkStatus || null;
  var loading = (!data || typeof data != "object") && !opts.loadFailed;
  var session = data && data.session ? data.session : null;
  var indices = data && data.indices ? data.indices : {};
  return TICKER_ITEMS.map(function(def){
    var out = { key:def.key, label:def.label, route:null, kind:def.kind, state:"unavailable",
                value:null, chgPct:null, chgAbs:null, dir:"neutral", asOf:null };
    if(def.key == "GIFT") return giftItem(out, opts.gift, now);
    if(loading){ out.state = "loading"; return out; }
    if(def.kind == "global") return globalItem(out, def, data, now);
    var q = indices[def.key];
    if(!q || !isNum(q.ltp)) return out;         // provider returned nothing for this symbol
    var fr = q.freshness || {};
    var ts = isNum(fr.sourceTimestamp) ? fr.sourceTimestamp : null;
    var age = ts != null ? Math.max(0, Math.round((now - ts) / 1000)) : null;
    out.value = q.ltp;
    out.asOf = istStamp(ts, now);
    out.state = (fr.status == "UNAVAILABLE") ? "unavailable" : stateOf(age, session, net);
    // The server rule (src/market/marketData.js) wins: only a verified real-time quote may be "live".
    if(out.state == "live" && fr.status && fr.status != "LIVE") out.state = "delayed";
    out.delayedBySec = fr.delayedBySec != null ? fr.delayedBySec : null;
    if(out.state == "unavailable"){ out.value = null; out.asOf = null; return out; }
    out.route = def.route;
    if(isNum(q.chgPct)){
      out.chgPct = q.chgPct;
      out.dir = q.chgPct > 0 ? "up" : (q.chgPct < 0 ? "down" : "neutral");
      out.chgAbs = pointsFor(q.ltp, q.chgPct, q.prevClose);
    }
    return out;
  });
}

// Points change shown next to the % change. The feed's previous close can be
// a different day from the one its % change uses (live site, Dec 17 2026:
// NIFTY -271.25 next to -0.03%, BANK NIFTY -811.85 next to +0.52%). The %
// drives the colour, so when the two disagree the points are worked out
// from the % instead, and the line always reads one way.
export function pointsFor(ltp, chgPct, prevClose){
  if(!isNum(ltp) || !isNum(chgPct)) return null;
  var fromPct = ltp - ltp / (1 + chgPct / 100);
  if(isNum(prevClose) && prevClose > 0){
    var pts = ltp - prevClose;
    var pctOfPts = pts / prevClose * 100;
    var sameSide = (pts >= 0) == (chgPct >= 0) || Math.abs(chgPct) < 0.005;
    if(sameSide && Math.abs(pctOfPts - chgPct) <= 0.15) return pts;
  }
  return fromPct;
}

// GIFT NIFTY from its own feed: { ltp, chg, chgPct, asOf (ms), source }. Its own trade time decides
// the label: up to 2 minutes old is live, up to 15 minutes delayed, older is last confirmed.
function giftItem(out, g, now){
  if(!g || !isNum(g.ltp) || g.ltp <= 0) return out;
  var age = isNum(g.asOf) ? Math.max(0, Math.round((now - g.asOf) / 1000)) : null;
  out.value = g.ltp;
  out.asOf = istStamp(isNum(g.asOf) ? g.asOf : null, now);
  out.state = age == null ? "lastconfirmed" : (age <= 120 ? "live" : (age <= DELAYED_MAX_S ? "delayed" : "lastconfirmed"));
  out.source = g.source || null;
  if(isNum(g.chgPct)){ out.chgPct = g.chgPct; out.dir = g.chgPct > 0 ? "up" : (g.chgPct < 0 ? "down" : "neutral"); }
  if(isNum(g.chg)) out.chgAbs = g.chg;
  return out;
}

// One item from the payload's global group (crude oil). Yahoo marks these DELAYED or STALE.
var GLOBAL_NAMES = { CRUDE:"Crude Oil (WTI)" };
function globalItem(out, def, data, now){
  var items = data && data.global && Array.isArray(data.global.items) ? data.global.items : [];
  var q = null;
  for(var i = 0; i < items.length; i++){ if(items[i] && items[i].name == GLOBAL_NAMES[def.key]) q = items[i]; }
  if(!q || !isNum(q.ltp)) return out;
  out.value = q.ltp;
  out.currency = "$";
  out.asOf = istStamp(isNum(q.ts) ? q.ts : null, now);
  out.state = q.freshness == "DELAYED" || q.freshness == "LIVE" ? "delayed" : "lastconfirmed";
  out.route = def.route;
  if(isNum(q.chgPct)){ out.chgPct = q.chgPct; out.dir = q.chgPct > 0 ? "up" : (q.chgPct < 0 ? "down" : "neutral"); }
  if(isNum(q.chg)) out.chgAbs = q.chg;
  return out;
}

// Dec 24 (his ask): USD/INR for the 6th Top Securities card on laptop / desktop, from the payload's
// macro.usdinr (Yahoo INR=X). Same item shape as the strip; unavailable when the feed sent nothing.
export function usdInrItem(data, now){
  var out = { key:"USDINR", label:"USD/INR", route:null, kind:"fx", state:"unavailable",
              value:null, chgPct:null, chgAbs:null, dir:"neutral", asOf:null, digits:4 };
  var q = data && data.macro ? data.macro.usdinr : null;
  if(!q || !isNum(q.ltp) || q.ltp <= 0) return out;
  out.value = q.ltp;
  out.asOf = istStamp(isNum(q.ts) ? q.ts : null, now != null ? now : Date.now());
  out.state = q.freshness == "LIVE" || q.freshness == "DELAYED" ? "delayed" : "lastconfirmed";
  if(isNum(q.chgPct)){ out.chgPct = q.chgPct; out.dir = q.chgPct > 0 ? "up" : (q.chgPct < 0 ? "down" : "neutral"); }
  if(isNum(q.chg)) out.chgAbs = q.chg;
  return out;
}

// Dec 24 (his ask, PC wasted space): the Top Securities cards. Phone: NIFTY 50, SENSEX, BANK NIFTY,
// GIFT NIFTY. Laptop / desktop (opts.wide): the same plus INDIA VIX and USD/INR, 6 cards across the
// full width. A card with no data (state unavailable, e.g. GIFT NIFTY with no feed) is left out.
export var SECURITY_KEYS = ["NIFTY", "SENSEX", "BANKNIFTY", "GIFT"];
export var SECURITY_KEYS_WIDE = ["NIFTY", "SENSEX", "BANKNIFTY", "GIFT", "VIX", "USDINR"];
export function securityItems(data, opts){
  opts = opts || {};
  var all = buildTickerItems(data, opts).concat([usdInrItem(data, opts.now)]);
  var keys = opts.wide ? SECURITY_KEYS_WIDE : SECURITY_KEYS;
  return keys.map(function(k){ return all.filter(function(it){ return it.key == k; })[0]; })
    .filter(function(x){ return x && x.state != "unavailable"; });
}

export function stateLabel(state){
  if(state == "live") return "LIVE";
  if(state == "delayed") return "UPDATED";
  if(state == "closed") return "CLOSED";
  if(state == "lastconfirmed") return "LAST CONFIRMED";
  if(state == "loading") return "LOADING";
  return "UNAVAILABLE";
}

// ---- Slim marquee helpers (pure) ---------------------------------------------------------
// The ticker strip shows only name, value and signed percent. Items without a valid value
// (loading, unavailable) are left out, never faked. GIFT NIFTY without a feed is the one exception: it is
// listed with the text "N/A" so the trader sees it is not available, never a number.

export function pctDir(pct){
  if(!isNum(pct)) return "neutral";
  if(Math.abs(pct) < 0.005) return "neutral";   // rounds to 0.00: unchanged, not green or red
  return pct > 0 ? "up" : "down";
}

export function formatTickerValue(v){
  if(!isNum(v)) return null;
  return v.toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });
}

// "+0.52%", "-0.40%", "0.00%". Null when the provider sent no change.
export function formatTickerPct(pct){
  if(!isNum(pct)) return null;
  if(Math.abs(pct) < 0.005) return "0.00%";
  return (pct > 0 ? "+" : "") + pct.toFixed(2) + "%";
}

// Items the strip may show, in configured order, each with ready display text.
export function visibleTickerItems(items){
  var out = [];
  var anyValue = (items || []).some(function(it){ return it && isNum(it.value) && it.state != "unavailable" && it.state != "loading"; });
  (items || []).forEach(function(it){
    if(it && it.key == "GIFT" && anyValue && !isNum(it.value)){
      out.push({ key:it.key, label:it.label, route:null, value:"N/A", pct:null, dir:"neutral", chgAbs:null });
      return;
    }
    if(!it || it.state == "unavailable" || it.state == "loading" || !isNum(it.value)) return;
    out.push({ key:it.key, label:it.label, route:it.route, value:(it.currency || "") + formatTickerValue(it.value),
               pct:formatTickerPct(it.chgPct), dir:pctDir(it.chgPct), chgAbs:it.chgAbs });
  });
  return out;
}

// How many copies of one item group make one marquee half at least as wide as the viewport.
// Two identical halves then loop with no gap: scrollLeft - half lands on identical pixels.
export function loopCopies(containerW, groupW){
  if(!isNum(containerW) || !isNum(groupW) || groupW <= 0) return 1;
  return Math.max(1, Math.ceil(containerW / groupW));
}

// Keep a scroll position inside [0, half) so the two halves join without a jump.
export function wrapOffset(pos, half){
  if(!isNum(pos) || !isNum(half) || half <= 0) return 0;
  var p = pos % half;
  return p < 0 ? p + half : p;
}
