// BreakoutPro - api/_lib/bigDeals.js
// Big Deals (Bulk / Block) for Home (Dec 25, his ask). Server only.
//
// Sources, in order:
//   1. NSE large-deals snapshot (the same one nseindia.com shows): the latest day's bulk and block
//      deals, with NSE's own "as on" date.
//   2. NSE historical bulk / block deals for the last 10 days, used during market hours, when the
//      snapshot already shows today's (not final) deals and Home must show the last full day.
//   3. NSE archive files bulk.csv / block.csv (latest day), if the two above fail.
//   4. A CSV the admin uploaded in the admin panel (NSE or BSE file). Saved in Upstash Redis only
//      (UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN). Without those keys an upload is refused
//      with reason no_store; nothing is saved anywhere else.
// His display rule: NSE / BSE publish the day's deals in the evening. During market time (9:00 AM to
// 7:00 PM IST on a trading day) Home shows the previous day's deals with the note that today's come
// at 7 PM. Nothing is invented: a deal is listed only as the exchange file gives it.
// Rules: no backtick, no triple-equals, ASCII only.

import { nseJson, nseText, NSE_HOME } from "./nseFetch.js";
import { openStore } from "./alertStore.js";
import { nseDate, istToday, addDays } from "./marketCalendar.js";
import { isTradingDayIndex } from "../../src/screens/BreakoutTfEngine.js";

var URL_SNAPSHOT = "https://www.nseindia.com/api/snapshot-capital-market-largedeal";
var URL_HIST_BULK = "https://www.nseindia.com/api/historical/bulk-deals";
var URL_HIST_BLOCK = "https://www.nseindia.com/api/historical/block-deals";
var URL_CSV_BULK = "https://nsearchives.nseindia.com/content/equities/bulk.csv";
var URL_CSV_BLOCK = "https://nsearchives.nseindia.com/content/equities/block.csv";
var REF = NSE_HOME + "market-data/large-deals";
export var STORE_KEY = "bp:deals:upload";
export var MAX_DEALS = 600;
var CACHE_MS = 10 * 60 * 1000;
var cache = { at:0, key:"", body:null };
export function _resetCache(){ cache = { at:0, key:"", body:null }; }

function num(v){
  if(typeof v == "number") return isFinite(v) ? v : null;
  var t = String(v == null ? "" : v).replace(/[,\s]/g, "");
  if(!t) return null;
  var n = Number(t);
  return isFinite(n) ? n : null;
}
function str(v){ return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }

function side(v){
  var t = str(v).toUpperCase();
  if(t == "B" || t.indexOf("BUY") == 0 || t == "P" || t.indexOf("PURCHASE") == 0) return "BUY";
  if(t == "S" || t.indexOf("SELL") == 0) return "SELL";
  return null;
}

// One clean deal, or null when a needed field is missing. kind: BULK | BLOCK.
export function makeDeal(o, kind, exchange){
  var date = nseDate(o.date);
  var sym = str(o.sym).toUpperCase();
  var qty = num(o.qty), price = num(o.price), sd = side(o.side);
  if(!date || !sym || !sd || qty == null || qty <= 0 || price == null || price <= 0) return null;
  return {
    date:date, kind:kind, exchange:exchange || "NSE", sym:sym, name:str(o.name) || sym,
    client:str(o.client) || null, side:sd, qty:qty, price:price, value:Math.round(qty * price)
  };
}

// NSE snapshot JSON -> { date, deals } or null.
export function parseSnapshot(j){
  if(!j || typeof j != "object") return null;
  var out = [];
  [["BULK_DEALS_DATA", "BULK"], ["BLOCK_DEALS_DATA", "BLOCK"]].forEach(function(p){
    var rows = j[p[0]];
    if(!Array.isArray(rows)) return;
    rows.forEach(function(r){
      if(!r) return;
      var d = makeDeal({ date:r.date || j.as_on_date, sym:r.symbol, name:r.name, client:r.clientName, side:r.buySell, qty:r.qty, price:r.watp }, p[1], "NSE");
      if(d) out.push(d);
    });
  });
  var date = nseDate(j.as_on_date) || (out[0] ? out[0].date : null);
  if(!date && !out.length) return null;
  return { date:date, deals:out };
}

// NSE historical JSON ({ data:[{ BD_DT_DATE, BD_SYMBOL, ... }] }) -> deals.
export function parseHistorical(j, kind){
  var rows = j && Array.isArray(j.data) ? j.data : (Array.isArray(j) ? j : null);
  if(!rows) return null;
  var out = [];
  rows.forEach(function(r){
    if(!r) return;
    var d = makeDeal({ date:r.BD_DT_DATE || r.date, sym:r.BD_SYMBOL || r.symbol, name:r.BD_SCRIP_NAME || r.name, client:r.BD_CLIENT_NAME || r.clientName,
      side:r.BD_BUY_SELL || r.buySell, qty:r.BD_QTY_TRD || r.qty, price:r.BD_TP_WATP || r.watp }, kind, "NSE");
    if(d) out.push(d);
  });
  return out;
}

// One CSV line -> cells (handles "quoted, cells" and "" inside quotes).
export function csvCells(line){
  var out = [], cur = "", q = false;
  for(var i = 0; i < line.length; i++){
    var ch = line.charAt(i);
    if(q){
      if(ch == "\"" && line.charAt(i + 1) == "\""){ cur += "\""; i++; }
      else if(ch == "\"") q = false;
      else cur += ch;
    } else if(ch == "\"") q = true;
    else if(ch == ","){ out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map(function(c){ return c.trim(); });
}

function findCol(head, tests){
  for(var i = 0; i < head.length; i++){
    var h = head[i].toLowerCase().replace(/[^a-z/ ]/g, "").trim();
    for(var k = 0; k < tests.length; k++) if(tests[k](h)) return i;
  }
  return -1;
}

// NSE (bulk.csv / block.csv) or BSE deal CSV text -> { exchange, deals, rows, skipped } or null when
// the header is not a deals file.
// NSE: Date, Symbol, Security Name, Client Name, Buy/Sell, Quantity Traded, Trade Price / Wght. Avg. Price, Remarks
// BSE: Deal Date, Security Code, Security Name, Client Name, Deal Type, Quantity, Price
export function parseDealsCsv(text, kind, exchange){
  var lines = String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/).filter(function(l){ return l.trim(); });
  if(lines.length < 2) return null;
  var head = csvCells(lines[0]);
  var cDate = findCol(head, [function(h){ return h == "date" || h == "deal date" || h.indexOf("date") >= 0; }]);
  var cSym = findCol(head, [function(h){ return h == "symbol"; }]);
  var cCode = findCol(head, [function(h){ return h == "security code" || h == "scrip code"; }]);
  var cName = findCol(head, [function(h){ return h == "security name" || h == "scrip name" || h == "company name"; }]);
  var cClient = findCol(head, [function(h){ return h.indexOf("client") >= 0; }]);
  var cSide = findCol(head, [function(h){ return h.indexOf("buy") >= 0 || h == "deal type" || h == "buysell"; }]);
  var cQty = findCol(head, [function(h){ return h.indexOf("quantity") >= 0 || h == "qty"; }]);
  var cPrice = findCol(head, [function(h){ return h.indexOf("price") >= 0 || h == "watp"; }]);
  if(cDate < 0 || cSide < 0 || cQty < 0 || cPrice < 0 || (cSym < 0 && cName < 0)) return null;
  var ex = exchange || (cSym >= 0 ? "NSE" : "BSE");
  var deals = [], skipped = 0;
  lines.slice(1).forEach(function(l){
    var c = csvCells(l);
    // BSE files have no NSE symbol: the security name (upper case) stands in, as the file gives it.
    var sym = cSym >= 0 ? c[cSym] : (c[cName] || c[cCode]);
    var d = makeDeal({ date:c[cDate], sym:sym, name:cName >= 0 ? c[cName] : sym, client:cClient >= 0 ? c[cClient] : "", side:c[cSide], qty:c[cQty], price:c[cPrice] }, kind, ex);
    if(d) deals.push(d); else skipped++;
  });
  return { exchange:ex, deals:deals, rows:lines.length - 1, skipped:skipped };
}

// ---- display rule (pure) --------------------------------------------------------------------------

function dayIndex(iso){ return Math.round(Date.parse(iso + "T00:00:00Z") / 86400000); }
function istMin(now){ var d = new Date(now + 19800000); return d.getUTCHours() * 60 + d.getUTCMinutes(); }

// True from 9:00 AM to 7:00 PM IST on a trading day: today's deals are not published yet.
export function inPublishWait(now){
  var today = istToday(now);
  if(!isTradingDayIndex(dayIndex(today))) return false;
  var m = istMin(now);
  return m >= 540 && m < 1140;
}

// Latest date in a deal list, optionally only dates before "before".
export function latestDate(deals, before){
  var best = null;
  (deals || []).forEach(function(d){
    if(before && d.date >= before) return;
    if(!best || d.date > best) best = d.date;
  });
  return best;
}

export function dealsOn(deals, date){ return (deals || []).filter(function(d){ return d.date == date; }); }

// Biggest first (by rupee value).
export function byValue(deals){ return (deals || []).slice().sort(function(a, b){ return b.value - a.value; }); }

// Picks what Home shows. nse / upload: { deals:[...], updatedAt } (either may be null).
// Returns { ok, date, deals, wait, source, updatedAt } - wait true means "today's come at 7 PM".
export function pickDisplay(nse, upload, now){
  var today = istToday(now);
  var wait = inPublishWait(now);
  var before = wait ? today : null;
  var nDate = nse ? latestDate(nse.deals, before) : null;
  var uDate = upload ? latestDate(upload.deals, before) : null;
  var useUpload = uDate && (!nDate || uDate >= nDate);
  var date = useUpload ? uDate : nDate;
  if(!date) return { ok:false, reason:"no_deals", wait:wait };
  var src = useUpload ? upload : nse;
  return {
    ok:true, date:date, wait:wait,
    source:useUpload ? ("upload_" + String(upload.exchange || "NSE").toLowerCase()) : "nse",
    updatedAt:useUpload ? (upload.updatedAt || null) : null,
    deals:byValue(dealsOn(src.deals, date))
  };
}

// Deals of one stock on the given date (for "Why is it moving?" reason c).
export function dealsForSymbol(view, sym){
  if(!view || !view.ok) return [];
  var s = String(sym || "").toUpperCase();
  return view.deals.filter(function(d){ return d.sym == s; });
}

// ---- fetch ----------------------------------------------------------------------------------------

function nseQuery(iso){ return iso.slice(8, 10) + "-" + iso.slice(5, 7) + "-" + iso.slice(0, 4); }

async function fetchNse(now){
  var today = istToday(now);
  var snap = null;
  try{ snap = parseSnapshot(await nseJson(URL_SNAPSHOT, REF)); }catch(e){ snap = null; }
  var deals = snap ? snap.deals.slice() : [];
  // During market time the snapshot may hold today's partial deals; get the last full days too.
  var needPast = inPublishWait(now) && (!snap || !latestDate(deals, today));
  if(needPast || !snap){
    var q = "?from=" + nseQuery(addDays(today, -10)) + "&to=" + nseQuery(today);
    try{ deals = deals.concat(parseHistorical(await nseJson(URL_HIST_BULK + q, REF), "BULK") || []); }catch(e){}
    try{ deals = deals.concat(parseHistorical(await nseJson(URL_HIST_BLOCK + q, REF), "BLOCK") || []); }catch(e){}
  }
  if(!deals.length){
    try{ var b = parseDealsCsv(await nseText(URL_CSV_BULK, REF), "BULK", "NSE"); if(b) deals = deals.concat(b.deals); }catch(e){}
    try{ var k = parseDealsCsv(await nseText(URL_CSV_BLOCK, REF), "BLOCK", "NSE"); if(k) deals = deals.concat(k.deals); }catch(e){}
  }
  return deals.length ? { deals:dedupe(deals) } : null;
}

export function dedupe(deals){
  var seen = {};
  return deals.filter(function(d){
    var k = [d.date, d.kind, d.sym, d.client, d.side, d.qty, d.price].join("|");
    if(seen[k]) return false;
    seen[k] = true;
    return true;
  });
}

async function readUpload(env){
  var store = openStore(env);
  if(!store) return null;
  try{
    var v = await store.get(STORE_KEY);
    if(!v) return null;
    var j = JSON.parse(v);
    return j && Array.isArray(j.deals) ? j : null;
  }catch(e){ return null; }
}

// Home's Big Deals answer. opts: { now, env }
export async function getBigDeals(opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var key = (inPublishWait(now) ? "w" : "n") + istToday(now);
  if(cache.body && cache.key == key && now - cache.at < CACHE_MS) return cache.body;
  var nse = await fetchNse(now).catch(function(){ return null; });
  var upload = await readUpload(opts.env);
  var view = pickDisplay(nse, upload, now);
  var body = Object.assign({ fetchedAt:new Date(now).toISOString(), nseOk:!!nse, uploadOk:!!upload }, view);
  if(view.ok) body.deals = view.deals.slice(0, 60);
  cache = { at:now, key:key, body:body };
  return body;
}

// Admin upload: parse, merge with the earlier upload (same dates replaced), save. Returns a summary.
export async function saveUpload(input, opts){
  opts = opts || {};
  var store = ("store" in opts) ? opts.store : openStore(opts.env);
  if(!store) return { ok:false, reason:"no_store" };
  var kind = String(input && input.kind || "").toUpperCase() == "BLOCK" ? "BLOCK" : "BULK";
  var parsed = parseDealsCsv(input && input.csv, kind, input && input.exchange ? String(input.exchange).toUpperCase() : null);
  if(!parsed) return { ok:false, reason:"not_a_deals_file" };
  if(!parsed.deals.length) return { ok:false, reason:"no_rows", rows:parsed.rows, skipped:parsed.skipped };
  var old = null;
  try{ var v = await store.get(STORE_KEY); old = v ? JSON.parse(v) : null; }catch(e){ old = null; }
  var dates = {};
  parsed.deals.forEach(function(d){ dates[d.date] = true; });
  var keep = old && Array.isArray(old.deals) ? old.deals.filter(function(d){ return !(dates[d.date] && d.kind == kind); }) : [];
  var all = byValue(dedupe(keep.concat(parsed.deals)));
  // Keep the newest days only.
  all.sort(function(a, b){ return a.date < b.date ? 1 : (a.date > b.date ? -1 : b.value - a.value); });
  all = all.slice(0, MAX_DEALS);
  var rec = { updatedAt:new Date(opts.now != null ? opts.now : Date.now()).toISOString(), exchange:parsed.exchange, deals:all };
  await store.set(STORE_KEY, JSON.stringify(rec));
  _resetCache();
  return { ok:true, saved:parsed.deals.length, skipped:parsed.skipped, exchange:parsed.exchange, kind:kind, dates:Object.keys(dates).sort() };
}
