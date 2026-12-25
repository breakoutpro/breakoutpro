// BreakoutPro - home/homeWhyModel.js
// Pure helpers and text for the Dec 25 Home (his order): live ticker, Range | Mood | Breakouts,
// Expiry Countdown | Results Today, "Why is it moving?" cards, the bottom features with Big Deals,
// and the one footer line. No React, so screens and tests share them.
// His own words are kept as he wrote them (Telugu in English letters) in English and Telugu;
// Hindi gets the same meaning in Hindi.
// Rules: no backtick, no triple-equals, ASCII only (non-ASCII is escaped).

import { fmtPrice } from "../../market/priceFormat.js";

var IST = 19800000;
function fin(v){ return typeof v == "number" && isFinite(v); }

var RS = "\u20B9";

var EN = {
  live:"LIVE", closed:"Market Closed",
  range:"Range", mood:"Mood", breakouts:"Breakouts",
  nearSup:"Near support", nearRes:"Near resistance", inRange:"In range", aboveHigh:"Above 3M high", belowLow:"Below 3M low",
  resShort:"R", supShort:"S",
  brkCount:"{n} today", brkCountDay:"{n} on {d}",
  expiryTitle:"Expiry Countdown", expiry:"NIFTY expiry: {d}d {h}h left", expiryHours:"NIFTY expiry: {h}h {m}m left", expiryOn:"{date}, 3:30 PM",
  resultsTitle:"Results Today", results:"Results Today: {n} companies", results1:"Results Today: 1 company", resultsTap:"Tap to see the list",
  whyTitle:"Why is it moving?", whySub:"Moved more than 3% with high volume", whySubDay:"Moved more than 3% with high volume on {d}",
  reason:"Reason", source:"Source", volume:"Volume",
  volMore:"Normal kanna {x}x ekkuva", volNormal:"Normal",
  noReason:"Confirmed news ledu. Volume {x}x perigindi. Reason inka telidu.",
  noReasonNoVol:"Confirmed news ledu. Reason inka telidu.",
  annSource:"NSE Announcement", newsSource:"News",
  dealBuy:"{client} bought {qty} shares at {price} ({kind} deal)",
  dealSell:"{client} sold {qty} shares at {price} ({kind} deal)",
  dealSource:"NSE {kind} Deal, {date}", dealSourceBse:"BSE {kind} Deal, {date}",
  sectorReason:"Whole sector moved: {index} {pct} today", sectorSource:"NSE sector index",
  openLink:"Open",
  scanners:"Smart Scanners", scannersSub:"Breakout, volume and candle scans",
  options:"Options Intelligence", optionsSub:"Option chain, OI and PCR",
  alerts:"Smart Alerts", alertsSub:"Watchlist alerts, even in the background",
  deals:"Big Deals (Bulk / Block)", dealsUpdated:"Updated {date}, 7:00 PM", dealsUpdatedAt:"Updated {date}, {time}",
  dealsWait:"Inna deals evening 7 ki vastayi", bulk:"Bulk", block:"Block", buy:"Buy", sell:"Sell",
  footer:"Real data. Nothing invented. No fake tips.",
  close:"Close"
};

var TE = {};   // his Telugu-English words are already the English pack

var HI = {
  live:"LIVE", closed:"\u092C\u093E\u091C\u093C\u093E\u0930 \u092C\u0902\u0926",
  range:"\u0930\u0947\u0902\u091C", mood:"\u092E\u0942\u0921", breakouts:"\u092C\u094D\u0930\u0947\u0915\u0906\u0909\u091F",
  brkCount:"\u0906\u091C {n}",
  expiryTitle:"\u090F\u0915\u094D\u0938\u092A\u093E\u092F\u0930\u0940", expiry:"NIFTY \u090F\u0915\u094D\u0938\u092A\u093E\u092F\u0930\u0940: {d}d {h}h \u092C\u093E\u0915\u0940", expiryHours:"NIFTY \u090F\u0915\u094D\u0938\u092A\u093E\u092F\u0930\u0940: {h}h {m}m \u092C\u093E\u0915\u0940",
  resultsTitle:"\u0906\u091C \u0915\u0947 \u0928\u0924\u0940\u091C\u0947", results:"\u0906\u091C \u0928\u0924\u0940\u091C\u0947: {n} \u0915\u0902\u092A\u0928\u093F\u092F\u093E\u0901", results1:"\u0906\u091C \u0928\u0924\u0940\u091C\u0947: 1 \u0915\u0902\u092A\u0928\u0940",
  whyTitle:"\u092F\u0939 \u0915\u094D\u092F\u094B\u0902 \u091A\u0932 \u0930\u0939\u093E \u0939\u0948?",
  reason:"\u0915\u093E\u0930\u0923", source:"\u0938\u094D\u0930\u094B\u0924", volume:"\u0935\u0949\u0932\u094D\u092F\u0942\u092E",
  volMore:"\u0938\u093E\u092E\u093E\u0928\u094D\u092F \u0938\u0947 {x}x \u091C\u093C\u094D\u092F\u093E\u0926\u093E", volNormal:"\u0938\u093E\u092E\u093E\u0928\u094D\u092F",
  noReason:"\u0915\u094B\u0908 \u092A\u0915\u094D\u0915\u0940 \u0916\u093C\u092C\u0930 \u0928\u0939\u0940\u0902\u0964 \u0935\u0949\u0932\u094D\u092F\u0942\u092E {x}x \u092C\u0922\u093C\u093E\u0964 \u0915\u093E\u0930\u0923 \u0905\u092D\u0940 \u092A\u0924\u093E \u0928\u0939\u0940\u0902\u0964",
  noReasonNoVol:"\u0915\u094B\u0908 \u092A\u0915\u094D\u0915\u0940 \u0916\u093C\u092C\u0930 \u0928\u0939\u0940\u0902\u0964 \u0915\u093E\u0930\u0923 \u0905\u092D\u0940 \u092A\u0924\u093E \u0928\u0939\u0940\u0902\u0964",
  dealsWait:"\u0906\u091C \u0915\u0940 \u0921\u0940\u0932\u094D\u0938 \u0936\u093E\u092E 7 \u092C\u091C\u0947 \u0906\u090F\u0901\u0917\u0940",
  footer:"\u0905\u0938\u0932\u0940 \u0921\u0947\u091F\u093E\u0964 \u0915\u0941\u091B \u092D\u0940 \u092C\u0928\u093E\u092F\u093E \u0928\u0939\u0940\u0902\u0964 \u0915\u094B\u0908 \u092B\u093C\u0930\u094D\u091C\u093C\u0940 \u091F\u093F\u092A\u094D\u0938 \u0928\u0939\u0940\u0902\u0964"
};

var PACKS = { en:EN, te:TE, hi:HI };

export function whyText(lang){
  var p = PACKS[lang] || EN;
  if(p == EN) return EN;
  var out = {};
  Object.keys(EN).forEach(function(k){ out[k] = p[k] != null ? p[k] : EN[k]; });
  return out;
}

export function fill(t, vars){
  return String(t || "").replace(/\{(\w+)\}/g, function(all, k){ return vars && vars[k] != null ? String(vars[k]) : ""; });
}

// ---- time --------------------------------------------------------------------------------------

var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// ms -> "10:42 AM" (IST)
export function istClock(ms){
  if(!fin(ms)) return "";
  var d = new Date(ms + IST);
  var h = d.getUTCHours(), m = d.getUTCMinutes();
  var ap = h >= 12 ? "PM" : "AM";
  var hh = h % 12 == 0 ? 12 : h % 12;
  return hh + ":" + (m < 10 ? "0" : "") + m + " " + ap;
}
// "2026-12-24" -> "24 Dec"
export function isoShort(iso){
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if(!m) return "";
  return (+m[3]) + " " + MON[+m[2] - 1];
}
export function istTodayIso(now){ return new Date((now == null ? Date.now() : now) + IST).toISOString().slice(0, 10); }

// ---- ticker --------------------------------------------------------------------------------------

// The two ticker items (NIFTY, BANKNIFTY) from the ONE market store, or [] when none has a price.
export function tickerItems(data){
  var ix = data && data.indices ? data.indices : {};
  return [["NIFTY", "NIFTY"], ["BANKNIFTY", "BANKNIFTY"]].map(function(k){
    var q = ix[k[0]];
    if(!q || !fin(q.ltp)) return null;
    var pts = fin(q.chgPct) ? q.ltp - q.ltp / (1 + q.chgPct / 100) : null;
    return { key:k[0], label:k[1], price:q.ltp, pct:fin(q.chgPct) ? q.chgPct : null, change:pts };
  }).filter(Boolean);
}

// ---- expiry ------------------------------------------------------------------------------------

// Expiry list (["2026-12-29", ...]) -> the next one that has not closed (3:30 PM IST), or null.
export function nextExpiry(list, now){
  var t = now == null ? Date.now() : now;
  var sorted = (list || []).map(function(x){ return String(x).slice(0, 10); }).filter(function(x){ return /^\d{4}-\d{2}-\d{2}$/.test(x); }).sort();
  for(var i = 0; i < sorted.length; i++){
    var end = Date.parse(sorted[i] + "T15:30:00+05:30");
    if(end > t) return { date:sorted[i], end:end };
  }
  return null;
}

// "NIFTY expiry: 2d 14h left" (or "5h 20m left" on the last day). null when no expiry is known.
export function expiryLine(list, now, tx){
  var t = now == null ? Date.now() : now;
  var nx = nextExpiry(list, t);
  if(!nx) return null;
  var mins = Math.max(0, Math.floor((nx.end - t) / 60000));
  var d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
  var T = tx || EN;
  return { date:nx.date, text:d > 0 ? fill(T.expiry, { d:d, h:h }) : fill(T.expiryHours, { h:h, m:m }), sub:fill(T.expiryOn, { date:isoShort(nx.date) }) };
}

// ---- results -----------------------------------------------------------------------------------

// NSE calendar answer -> today's financial results (one row per company), or null when unknown.
export function resultsToday(cal, now){
  if(!cal || !cal.results || cal.results.status != "live" || !Array.isArray(cal.results.items)) return null;
  var today = istTodayIso(now);
  var seen = {}, out = [];
  cal.results.items.forEach(function(r){
    if(!r || !r.isResults || r.date != today || seen[r.symbol]) return;
    seen[r.symbol] = true;
    out.push({ symbol:r.symbol, company:r.company || r.symbol, purpose:r.purpose || "" });
  });
  return out;
}

export function resultsLine(list, tx){
  var T = tx || EN;
  if(!list || !list.length) return null;
  return list.length == 1 ? T.results1 : fill(T.results, { n:list.length });
}

// ---- why is it moving ----------------------------------------------------------------------------

export function pctText(p){
  if(!fin(p)) return "";
  if(Math.abs(p) < 0.005) return "0.00%";
  return (p > 0 ? "+" : "-") + Math.abs(p).toFixed(1) + "%";
}
export function xText(v){
  if(!fin(v)) return "";
  return v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
}

// 1250000 -> "12.5 lakh", 23000000 -> "2.3 crore", 4500 -> "4,500"
export function qtyText(q){
  if(!fin(q)) return "";
  if(q >= 1e7) return (Math.round(q / 1e6) / 10) + " crore";
  if(q >= 1e5) return (Math.round(q / 1e4) / 10) + " lakh";
  return Math.round(q).toLocaleString("en-IN");
}
// rupees -> "Rs 245.3 Cr" style with the rupee sign
export function valueCr(v){
  if(!fin(v)) return "";
  var cr = v / 1e7;
  return RS + (cr >= 100 ? Math.round(cr).toLocaleString("en-IN") : (Math.round(cr * 10) / 10)) + " Cr";
}
function cap(s){ s = String(s || "").toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }

// One "Why is it moving?" card -> its display lines.
export function whyLines(card, tx){
  var T = tx || EN;
  var r = card ? card.reason : null;
  var vx = card && fin(card.volX) ? card.volX : null;
  var out = {
    sym:card ? card.sym : "", pct:pctText(card ? card.pct : null), up:card && card.pct > 0,
    price:card && fin(card.ltp) ? fmtPrice(card.ltp) : "",
    reason:null, source:null, link:null, noReason:false,
    volume:vx != null ? (vx >= 1.2 ? fill(T.volMore, { x:xText(vx) }) : T.volNormal) : null
  };
  if(!r){
    out.noReason = true;
    out.reason = vx != null && vx >= 1.2 ? fill(T.noReason, { x:xText(vx) }) : T.noReasonNoVol;
    return out;
  }
  if(r.kind == "announcement"){
    out.reason = r.text || r.title || "";
    out.source = T.annSource + (fin(r.time) ? ", " + istClock(r.time) : "");
    out.link = r.link || null;
  } else if(r.kind == "news"){
    out.reason = r.headline || "";
    out.source = (r.source || T.newsSource) + (fin(r.time) ? ", " + istClock(r.time) : "");
    out.link = r.link || null;
  } else if(r.kind == "deal"){
    out.reason = fill(r.side == "SELL" ? T.dealSell : T.dealBuy, { client:r.client || "", qty:qtyText(r.qty), price:RS + fmtPrice(r.price), kind:cap(r.dealKind) });
    out.source = fill(r.exchange == "BSE" ? T.dealSourceBse : T.dealSource, { kind:cap(r.dealKind), date:isoShort(r.date) });
  } else if(r.kind == "sector"){
    out.reason = fill(T.sectorReason, { index:r.index, pct:pctText(r.pct) });
    out.source = T.sectorSource;
  }
  return out;
}

// ---- big deals ------------------------------------------------------------------------------------

// The deals answer -> what the card shows (top n by value), or null when there is nothing.
export function dealsCard(d, tx, n){
  var T = tx || EN;
  if(!d || !d.ok || !Array.isArray(d.deals) || !d.deals.length) return null;
  var up = d.updatedAt ? Date.parse(d.updatedAt) : null;
  var updated = up && d.source && d.source.indexOf("upload") == 0
    ? fill(T.dealsUpdatedAt, { date:isoShort(istTodayIso(up)), time:istClock(up) })
    : fill(T.dealsUpdated, { date:isoShort(d.date) });
  return {
    date:d.date, updated:updated, wait:d.wait ? T.dealsWait : null,
    rows:d.deals.slice(0, n || 5).map(function(x){
      return { sym:x.sym, kind:x.kind == "BLOCK" ? T.block : T.bulk, side:x.side == "SELL" ? T.sell : T.buy, sell:x.side == "SELL",
        client:x.client || "", qty:qtyText(x.qty), price:RS + fmtPrice(x.price), value:valueCr(x.value) };
    }),
    total:d.deals.length
  };
}
