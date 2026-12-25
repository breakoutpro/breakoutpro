// BreakoutPro - api/_lib/nseFetch.js
// Small helpers to read NSE's public website data from the server (Dec 25, his ask: "Why is it
// moving?" and Big Deals). NSE wants its home-page cookies first; warmNse() (giftNifty.js) opens the
// home page once and reuses the cookies for 10 minutes. One call at a time is safest: NSE slows down
// a burst of calls from one address.
// Rules: no backtick, no triple-equals, ASCII only.

import { warmNse, timed } from "./giftNifty.js";

export var NSE_HOME = "https://www.nseindia.com/";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// After a failed or slow NSE call, skip NSE for 90 seconds, so one function call never waits on
// NSE again and again (each wait counts against the 30 s function limit).
var down = { until:0 };
export function nseIsDown(){ return down.until > Date.now(); }
export function _resetNse(){ down.until = 0; }
function markDown(){ down.until = Date.now() + 90000; }

async function cookie(){
  try{
    return await Promise.race([warmNse(), new Promise(function(r){ setTimeout(function(){ r(""); }, 4000); })]);
  }catch(e){ return ""; }
}

async function call(url, referer, ms, accept){
  if(nseIsDown()) throw new Error("nse_down");
  var ck = await cookie();
  try{
    var r = await timed(url, { headers:{ "User-Agent":UA, "Accept":accept, "Accept-Language":"en-US,en;q=0.9", "Referer":referer || NSE_HOME, "Cookie":ck || "" } }, ms || 5000);
    if(!r.ok){ if(r.status == 403 || r.status >= 500) markDown(); throw new Error("nse_http_" + r.status); }
    return r;
  }catch(e){
    if(String(e && e.message || "").indexOf("nse_http_") != 0) markDown();
    throw e;
  }
}

// JSON from an NSE api URL. Throws on a non-200 answer or bad JSON.
export async function nseJson(url, referer, ms){
  var r = await call(url, referer, ms, "application/json, text/plain, */*");
  return await r.json();
}

// Text (CSV) from an NSE archive URL.
export async function nseText(url, referer, ms){
  var r = await call(url, referer, ms, "text/csv, text/plain, */*");
  return await r.text();
}
