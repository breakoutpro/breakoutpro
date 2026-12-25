// BreakoutPro - api/_lib/nseFetch.js
// Small helpers to read NSE's public website data from the server (Dec 25, his ask: "Why is it
// moving?" and Big Deals). NSE wants its home-page cookies first; warmNse() (giftNifty.js) opens the
// home page once and reuses the cookies for 10 minutes. One call at a time is safest: NSE slows down
// a burst of calls from one address.
// Rules: no backtick, no triple-equals, ASCII only.

import { warmNse, timed } from "./giftNifty.js";

export var NSE_HOME = "https://www.nseindia.com/";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

async function cookie(){
  try{ return await warmNse(); }catch(e){ return ""; }
}

// JSON from an NSE api URL. Throws on a non-200 answer or bad JSON.
export async function nseJson(url, referer, ms){
  var ck = await cookie();
  var r = await timed(url, { headers:{ "User-Agent":UA, "Accept":"application/json, text/plain, */*", "Accept-Language":"en-US,en;q=0.9", "Referer":referer || NSE_HOME, "Cookie":ck || "" } }, ms || 6000);
  if(!r.ok) throw new Error("nse_http_" + r.status);
  return await r.json();
}

// Text (CSV) from an NSE archive URL.
export async function nseText(url, referer, ms){
  var ck = await cookie();
  var r = await timed(url, { headers:{ "User-Agent":UA, "Accept":"text/csv, text/plain, */*", "Referer":referer || NSE_HOME, "Cookie":ck || "" } }, ms || 6000);
  if(!r.ok) throw new Error("nse_http_" + r.status);
  return await r.text();
}
