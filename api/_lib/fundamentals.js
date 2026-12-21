// BreakoutPro - api/_lib/fundamentals.js
// "30-Second Fundamental Health" for ONE NSE stock (Dec 21, his ask). Server only.
//   roe          - return on equity, % (Yahoo Finance quoteSummary financialData)
//   debtToEquity - total debt / equity as a ratio, e.g. 0.42 (Yahoo reports it in %, / 100 here)
//   holding      - latest promoter and FII shareholding and the change from the quarter before
//                  (NSE shareholding pattern filings: corporate-share-holdings-master)
// Market cap and the Large / Mid / Small badge come from the existing profile action.
// Every field Yahoo or NSE does not answer stays null and the app shows "Data unavailable".
// Nothing is estimated. Data only, not advice.
// Rules: no backtick, no triple-equals, ASCII only.

import { getCrumb } from "./marketFeed.js";
import { warmNse, timed } from "./giftNifty.js";

var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
var NSE_HOME = "https://www.nseindia.com/";
var TTL_MS = 6 * 60 * 60 * 1000;
var CACHE = {};

function isNum(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v * 100) / 100; }
function raw(o){ return o && typeof o == "object" ? (isNum(o.raw) ? o.raw : null) : (isNum(o) ? o : null); }
function numText(v){
  if(v == null) return null;
  var n = parseFloat(String(v).replace(/,/g, ""));
  return isFinite(n) ? n : null;
}

// Pure: Yahoo quoteSummary result -> { roe, debtToEquity }.
export function parseYahooFundamentals(res){
  var fd = res && res.financialData ? res.financialData : {};
  var roe = raw(fd.returnOnEquity);
  var de = raw(fd.debtToEquity);
  return {
    roe: roe != null ? r2(roe * 100) : null,
    debtToEquity: de != null && de >= 0 ? r2(de / 100) : null
  };
}

// Pure: NSE shareholding master rows -> { asOf, prevAsOf, promoter, promoterChg, fii, fiiChg }.
// Rows hold one filing per quarter; the newest two quarters are compared. Field names are read
// defensively because NSE does not document them.
export function parseHoldings(rows){
  if(!Array.isArray(rows) || !rows.length) return null;
  function when(r){
    var s = r.date || r.asOnDate || r.quarter || r.broadcastDate || r.submissionDate || "";
    var t = Date.parse(String(s).replace(/-/g, " "));
    return isFinite(t) ? t : 0;
  }
  function pick(r, keys, re){
    for(var i = 0; i < keys.length; i++){ var v = numText(r[keys[i]]); if(v != null) return v; }
    var ks = Object.keys(r);
    for(var k = 0; k < ks.length; k++){
      if(!re.test(ks[k])) continue;
      var x = numText(r[ks[k]]);
      if(x != null && x >= 0 && x <= 100) return x;
    }
    return null;
  }
  var PROM = ["pr_and_prgrp", "promoterAndPromoterGroup", "promoter", "promoters"];
  var FII = ["fii", "fiis", "foreignPortfolioInvestors", "fpi", "fii_fpi"];
  var seen = {}, list = [];
  rows.forEach(function(r){
    if(!r || typeof r != "object") return;
    var t = when(r);
    if(!t || seen[t]) return;
    seen[t] = true;
    list.push({ t:t, promoter:pick(r, PROM, /promot|pr_and/i), fii:pick(r, FII, /^fii|^fpi|foreign/i) });
  });
  list.sort(function(a, b){ return b.t - a.t; });
  if(!list.length) return null;
  var a = list[0], b = list.length > 1 ? list[1] : null;
  function chg(k){ return b && a[k] != null && b[k] != null ? r2(a[k] - b[k]) : null; }
  return {
    asOf: new Date(a.t).toISOString().slice(0, 10),
    prevAsOf: b ? new Date(b.t).toISOString().slice(0, 10) : null,
    promoter: a.promoter, promoterChg: chg("promoter"),
    fii: a.fii, fiiChg: chg("fii")
  };
}

async function yahooFundamentals(sym){
  try{
    var auth = await getCrumb({});
    var url = "https://query1.finance.yahoo.com/v10/finance/quoteSummary/" + encodeURIComponent(sym + ".NS") + "?modules=financialData";
    if(auth.crumb) url += "&crumb=" + encodeURIComponent(auth.crumb);
    var headers = { "User-Agent":"Mozilla/5.0", "Accept":"application/json" };
    if(auth.cookie) headers.Cookie = auth.cookie;
    var r = await timed(url, { headers:headers }, 7000);
    if(!r.ok) return { roe:null, debtToEquity:null, reason:"yahoo_http_" + r.status };
    var j = await r.json();
    var res = j && j.quoteSummary && j.quoteSummary.result && j.quoteSummary.result[0];
    return parseYahooFundamentals(res);
  }catch(e){ return { roe:null, debtToEquity:null, reason:"yahoo_error" }; }
}

async function nseHoldings(sym){
  try{
    var ck = "";
    try{ ck = await warmNse(); }catch(e){ ck = ""; }
    var url = NSE_HOME + "api/corporate-share-holdings-master?index=equities&symbol=" + encodeURIComponent(sym);
    var r = await timed(url, { headers:{ "User-Agent":UA, "Accept":"application/json, text/plain, */*", "Accept-Language":"en-US,en;q=0.9",
      "Referer":NSE_HOME + "companies-listing/corporate-filings-shareholding-pattern", "Cookie":ck } }, 9000);
    if(!r.ok) return { holding:null, reason:"nse_http_" + r.status };
    var txt = await r.text();
    var j = null;
    try{ j = JSON.parse(txt); }catch(e){ return { holding:null, reason:"nse_not_json" }; }
    var rows = Array.isArray(j) ? j : (j && Array.isArray(j.data) ? j.data : null);
    return { holding:parseHoldings(rows), fields:rows && rows[0] ? Object.keys(rows[0]).slice(0, 30) : null };
  }catch(e){ return { holding:null, reason:"nse_error " + String(e && (e.name || e.message) || e).slice(0, 40) }; }
}

export async function getFundamentals(symbol, opts){
  var sym = String(symbol || "").toUpperCase().trim().replace(/\.NS$/, "");
  if(!/^[A-Z0-9&-]{1,20}$/.test(sym)) return { ok:false, reason:"bad_symbol" };
  var hit = CACHE[sym];
  if(hit && Date.now() - hit.at < TTL_MS && !(opts && opts.debug)) return hit.body;
  var got = await Promise.all([ yahooFundamentals(sym), nseHoldings(sym) ]);
  var y = got[0], h = got[1];
  var body = {
    ok:true, sym:sym, fetchedAt:Date.now(),
    roe:y.roe, debtToEquity:y.debtToEquity, ratiosSource:(y.roe != null || y.debtToEquity != null) ? "Yahoo Finance" : null,
    holding:h.holding, holdingSource:h.holding ? "NSE shareholding pattern" : null
  };
  if(opts && opts.debug) body.debug = { yahoo:y.reason || null, nse:h.reason || null, nseFields:h.fields || null };
  var complete = body.roe != null && body.debtToEquity != null && body.holding;
  if(complete) CACHE[sym] = { at:Date.now(), body:body };
  return body;
}
