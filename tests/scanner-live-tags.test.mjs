import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { liveMover, liveScan, todayBreakouts, isoDay } from "../src/market/liveScan.js";

// Dec 24 (his ask): Scanner tags must agree with the live price beside them.
function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

// 16 flat sessions between 100 and 110, volume 1000, ending 2026-12-23.
function tail(lastClose){
  var out = [];
  for(var i = 0; i < 16; i++) out.push([105, 110, i == 15 ? Math.min(100, lastClose - 1) : 100, i == 15 ? lastClose : 105, 1000]);
  return out;
}
function mover(date, t){
  return { sym:"JIOFIN", date:date, ltp:t[t.length - 1][3], prevClose:105, chgPct:-1, volRatio:1, ema20:105, ema20Prev:105, ema50:105, ema50Prev:105,
    rsi14:50, rsiAvg:{ last:[1, 1], prev:[1, 1] }, high52:120, low52:90, mini:null, candleTag:null, tail:t };
}
// 2026-12-24 10:00 IST (market open).
var NOW = Date.UTC(2026, 11, 24, 4, 30);

test("daily bar a day behind: today's candle comes from the live quote", function(){
  var m = mover("2026-12-23", tail(99)); // yesterday closed below the range (old tag: breakdown)
  var q = { price:101, changePct:2.02, prevClose:99, open:99.5, high:101.5, low:99.2, volume:2600, status:"LIVE", asOf:NOW };
  var r = liveMover(m, q, NOW);
  assert.equal(r.date, "2026-12-24");
  assert.equal(r.liveTags, true);
  assert.equal(r.tags.indexOf("breakdown"), -1, "no Below Support tag beside a green move");
  assert.equal(r.chgPct, 2.02);
  assert.equal(r.priorLow, 98, "yesterday is part of the 15 sessions before today");
  assert.equal(r.volRatio, 2.6);
  assert.ok(r.tags.indexOf("volspike") >= 0);
  assert.equal(r.prevClose, 99);
  assert.ok(r.mini && r.mini.length == 5 && r.mini[4][3] == 101);
});

test("same session: live price above the 15-session high is a breakout", function(){
  var t = tail(105); t.push([106, 108, 105, 107, 500]);
  var m = mover("2026-12-24", t);
  var r = liveMover(m, { price:111, changePct:5.71, status:"LIVE", asOf:NOW, high:111.2, low:105 }, NOW);
  assert.deepEqual(r.tags, ["breakout"]);
  assert.equal(r.priorHigh, 110);
  assert.ok(r.ema20 > 105 && r.ema20Prev == 105);
});

test("a quote older than the daily bar, or no quote, keeps the scanner row", function(){
  var t = tail(105); t.push([106, 108, 105, 107, 500]);
  var m = mover("2026-12-24", t);
  assert.equal(liveMover(m, null, NOW), m);
  assert.equal(liveMover(m, { price:104, status:"UNAVAILABLE", asOf:NOW }, NOW), m);
  var old = Date.UTC(2026, 11, 23, 9, 0);
  assert.equal(liveMover(m, { price:104, status:"STALE", asOf:old, closed:true }, NOW), m);
});

test("liveScan rebuilds results; todayBreakouts lists live breakouts first", function(){
  var a = mover("2026-12-23", tail(105)); a.sym = "TITAN";
  var b = mover("2026-12-23", tail(105)); b.sym = "INFY";
  var c = mover("2026-12-23", tail(105)); c.sym = "TCS";
  var scan = { movers:[a, b, c], rows:[{ sym:"INFY", tags:["breakdown"] }, { sym:"TCS", tags:["breakout"] }] };
  var quotes = {
    TITAN:{ price:112, changePct:6.7, open:106, high:112, low:105, volume:2300, status:"LIVE", asOf:NOW },
    INFY:{ price:104, changePct:-1, open:105, high:105, low:103.5, volume:900, status:"LIVE", asOf:NOW }
  };
  var live = liveScan(scan, quotes, NOW);
  var syms = live.rows.map(function(r){ return r.sym; });
  assert.ok(syms.indexOf("TITAN") >= 0, "TITAN tagged from the live price");
  assert.equal(syms.indexOf("INFY"), -1, "INFY old breakdown dropped: live price is inside the range");
  assert.ok(syms.indexOf("TCS") >= 0, "no quote -> scanner result kept");
  var feed = todayBreakouts(live, 3);
  assert.equal(feed.length, 1);
  assert.equal(feed[0].sym, "TITAN");
  assert.deepEqual(feed[0].words.map(function(w){ return w.t; }), ["15D Breakout", "Volume 2.3x"]);
  assert.equal(isoDay("2026-12-24") - isoDay("2026-12-23"), 1);
});

test("server sends tail + rsiAvg; Scanner and Home use the live re-check; files follow the rules", function(){
  var api = read("api/scanner-data.js");
  assert.ok(api.indexOf("var mv = mover(WATCHLIST[i], stockData[i], true);") > 0);
  assert.ok(api.indexOf("tail: withTail ? tailOf(candles) : undefined") > 0);
  assert.ok(read("src/screens/Scanner.jsx").indexOf("useLiveScan(useLiveScanner())") > 0);
  var hub = read("src/screens/home/HomeHub.jsx");
  assert.ok(hub.indexOf("useLiveScan(useScannerData())") > 0 && hub.indexOf("<HomeRangeMoodRow mm={props.mm} breakouts={wide ? brkPc : brk}") > 0);
  ["src/market/liveScan.js", "src/market/useLiveScan.js", "src/screens/home/HomeTodayBreakouts.jsx", "src/screens/home/HomeHub.jsx", "src/screens/home/HomeSignalRows.jsx", "api/scanner-data.js"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("`") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
  });
  var home = read("src/screens/home/HomeTodayBreakouts.jsx");
  assert.ok(home.indexOf("if(!rows.length) return null;") > 0, "no breakouts -> no section");
  assert.ok(!/\b(buy|sell|target|stop ?loss)\b/i.test(home), "data words only");
});

// Real preview data, Dec 24 2026 14:23 IST (Yahoo daily candles + the same quote). The morning case is
// replayed by dropping today's bar: the live re-check must give the same tags the full-day scan gives.
var REAL = {
  BHARTIARTL:{ tail:[[2059.4,2059.4,2013.8,2053.9,8375891],[2053.7,2069,2040.7,2049,3447757],[2050.6,2055,2021.5,2055,3861537],[2050,2069.1,2033.1,2033.8,6417791],[2033.8,2060.5,2004.7,2030.9,7562417],[2022,2038,1988.2,2000,8144854],[1985.1,2028.1,1980.7,2024,4079179],[2022,2022,1993.3,2016.3,3050770],[2022.9,2044.5,2003.5,2021.2,6209892],[2004.6,2022.1,2002.5,2020.8,3069953],[2023.8,2040,1998.2,2038,3718708],[2033.7,2037,1984,2002.4,16147158],[2006,2022,1991,2016.9,5136735],[2022.9,2022.9,1966.9,1990,7227082],[1990.1,1992.8,1971.7,1990,5043776],[1983,1985,1930.6,1937.2,5244292]],
    ema20:2030.07, ema50:2010.73, rsi:[8.1189,11.2533],
    q:{ price:1937.1, changePct:-2.6581593, prevClose:1990, open:1983, high:1985, low:1930.6, volume:5244414 }, server:["breakdown"] },
  JIOFIN:{ tail:[[219.42,221.18,218.01,218.1,6718976],[218.1,218.68,214.75,216.5,9926012],[216.5,217.55,215,217.4,8365236],[217.11,218.88,214,214.3,9700231],[214.7,218,213.5,215.7,10780348],[214.89,215.89,212.65,212.65,7152688],[211.11,214.25,210.01,213.1,7729310],[213.75,215.24,211.61,212.49,6931664],[214.5,214.5,211,212.45,5550317],[212.4,213.9,210.55,210.55,7929142],[212.26,212.65,208.5,211.2,11292518],[212,212.07,209.55,210.12,14487062],[210.12,210.5,204.5,204.5,14976316],[204.61,205.28,200.32,201.78,20590515],[201.78,205.49,201.15,204.5,13170244],[204.33,204.62,201.95,202.54,5844154]],
    ema20:212.71, ema50:217.85, rsi:[0.7727,1.5271],
    q:{ price:202.54, changePct:-0.95834476, prevClose:204.5, open:204.33, high:204.62, low:201.95, volume:5844154 }, server:[] }
};

test("real data: morning replay (daily bar missing) gives the same tags as the full-day scan", function(){
  Object.keys(REAL).forEach(function(sym){
    var x = REAL[sym];
    var m = { sym:sym, date:"2026-12-23", ltp:x.tail[x.tail.length - 2][3], ema20:x.ema20, ema50:x.ema50, rsiAvg:{ last:x.rsi, prev:x.rsi },
      high52:3000, low52:1, tail:x.tail.slice(0, -1) };
    var r = liveMover(m, Object.assign({ status:"DELAYED", asOf:NOW }, x.q), NOW);
    assert.equal(r.date, "2026-12-24", sym);
    assert.deepEqual(r.tags, x.server, sym + " tags");
    assert.ok(Math.abs(r.chgPct - x.q.changePct) < 0.01, sym + " % change is the quote's");
  });
});
