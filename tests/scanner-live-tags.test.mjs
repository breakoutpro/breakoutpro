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
  assert.ok(hub.indexOf("useLiveScan(useScannerData())") > 0 && hub.indexOf("<HomeTodayBreakouts") > 0);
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
