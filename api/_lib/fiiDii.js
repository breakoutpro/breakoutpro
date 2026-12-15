// BreakoutPro - api/_lib/fiiDii.js
// FII / FPI and DII daily cash-market activity (buy, sell, net in Rs crore) from NSE's own
// public report (the "FII / DII trading activity" table on nseindia.com). Server only.
// NSE publishes it once a day after the market closes, for the latest trading date.
// If NSE does not answer, the result says unavailable and the app shows an empty state -
// never a made-up number.
// Rules: no backtick, no triple-equals, ASCII only.

import { warmNse, timed } from "./giftNifty.js";

var NSE_HOME = "https://www.nseindia.com/";
var NSE_FIIDII = "https://www.nseindia.com/api/fiidiiTradeReact";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
var CACHE_MS = 15 * 60 * 1000;
var cache = { at:0, body:null };

function num(v){
  if(v == null || v == "") return null;
  var n = Number(String(v).replace(/,/g, ""));
  return isFinite(n) ? n : null;
}

// Pure: NSE rows -> { date, fii:{buy,sell,net}, dii:{buy,sell,net} } or null.
export function parseFiiDii(rows){
  if(!Array.isArray(rows)) return null;
  var out = { date:null, fii:null, dii:null };
  rows.forEach(function(r){
    if(!r || typeof r.category != "string") return;
    var cat = r.category.toUpperCase();
    var v = { buy:num(r.buyValue), sell:num(r.sellValue), net:num(r.netValue) };
    if(v.net == null && v.buy != null && v.sell != null) v.net = Math.round((v.buy - v.sell) * 100) / 100;
    if(v.buy == null && v.sell == null && v.net == null) return;
    if(cat.indexOf("FII") >= 0 || cat.indexOf("FPI") >= 0) out.fii = v;
    else if(cat.indexOf("DII") >= 0) out.dii = v;
    if(r.date && !out.date) out.date = String(r.date);
  });
  if(!out.fii && !out.dii) return null;
  return out;
}

export async function getFiiDii(){
  if(cache.body && Date.now() - cache.at < CACHE_MS) return cache.body;
  try{
    var ck = await warmNse();
    var r = await timed(NSE_FIIDII, { headers:{ "User-Agent":UA, "Accept":"application/json", "Referer":NSE_HOME + "reports/fii-dii", "Cookie":ck || "" } }, 7000);
    if(!r.ok) return { ok:false, reason:"nse_http_" + r.status };
    var j = await r.json().catch(function(){ return null; });
    var p = parseFiiDii(j);
    if(!p) return { ok:false, reason:"nse_no_value" };
    var body = { ok:true, source:"NSE", fetchedAt:new Date().toISOString(), date:p.date, fii:p.fii, dii:p.dii };
    cache = { at:Date.now(), body:body };
    return body;
  }catch(e){
    return { ok:false, reason:"nse_unreachable" };
  }
}
