// Tests for the pro terminal upgrade: candle bot, smart watchlist limit, scanner model,
// support / rejection zones and the RSS news helpers. Rules: no backtick, no triple-equals.
import test from "node:test";
import assert from "node:assert/strict";
import { toBars, aggregate, detectSignals, signalText, eventKey, isFresh } from "../src/alerts/candleBot.js";
import { canAdd, activeSmart, FREE_LIMIT } from "../src/hooks/useSmartWatch.js";
import { runScan, SCANS } from "../src/screens/scannerModel.js";
import { supplyDemandZones, capCategory, formatCr, floorPivots } from "../src/utils/stockZones.js";
import { parseRss, stockKeywords, mentionsStock, mergeItems } from "../api/_lib/rss.js";
import { parseGoogleMcap } from "../api/_lib/stockProfile.js";

var DAY = Date.UTC(2026, 11, 10) - 19800000;   // 10 Dec 2026 00:00 IST
var OPEN = DAY + 555 * 60000;                  // 09:15 IST

function minuteBars(n, f){
  var out = [];
  for(var i = 0; i < n; i++){ var b = f(i); out.push({ t:OPEN + i * 60000, o:b[0], h:b[1], l:b[2], c:b[3], v:100 }); }
  return out;
}

test("toBars turns API candles (seconds) into bars (ms) and drops bad rows", function(){
  var b = toBars([{ time:100, open:1, high:2, low:0.5, close:1.5, volume:9 }, { time:200, open:1, high:0.5, low:2, close:1 }, null]);
  assert.equal(b.length, 1); assert.equal(b[0].t, 100000); assert.equal(b[0].c, 1.5);
});

test("aggregate builds 3m and 10m bars from 09:15 IST and keeps only complete buckets", function(){
  var b = minuteBars(25, function(i){ return [100 + i, 101 + i, 99 + i, 100.5 + i]; });
  var b3 = aggregate(b, 3, OPEN + 25 * 60000);
  assert.equal(b3.length, 8);                        // 24 minutes complete, minute 25 still open
  assert.equal(b3[0].t, OPEN); assert.equal(b3[0].o, 100); assert.equal(b3[0].h, 103); assert.equal(b3[0].l, 99); assert.equal(b3[0].c, 102.5); assert.equal(b3[0].v, 300);
  var b10 = aggregate(b, 10, OPEN + 25 * 60000);
  assert.equal(b10.length, 2);
  assert.equal(b10[1].t, OPEN + 600000);
});

test("detectSignals needs history and finds a breakout on the last bar", function(){
  assert.equal(detectSignals([]).ok, false);
  var bars = minuteBars(30, function(i){ return i < 29 ? [100, 101, 99, 100.2] : [100.2, 104, 100.1, 103.8]; });
  var r = detectSignals(bars);
  assert.ok(r.ok);
  assert.ok(r.signals.some(function(s){ return s.id == "breakout" && s.direction == "up"; }));
});

test("detectSignals finds a doji on a quiet last bar", function(){
  var bars = minuteBars(30, function(i){ return i < 29 ? [100 + (i % 2), 101.5 + (i % 2), 99 + (i % 2), 100.8 + (i % 2)] : [100.5, 101.2, 99.8, 100.52]; });
  var r = detectSignals(bars);
  assert.ok(r.signals.some(function(s){ return s.id == "doji"; }));
});

test("alert text and dedupe key read like a trader would say it", function(){
  assert.equal(signalText("NIFTY", 5, { id:"doji", label:"Doji" }), "NIFTY 5-minute Doji formed. Filter result, check the chart.");
  assert.equal(signalText("BANKNIFTY", 10, { id:"bullish_engulfing", label:"Bullish Engulfing" }), "BANK NIFTY 10-minute Bullish Engulfing formed. Filter result, check the chart.");
  assert.equal(signalText("RELIANCE", 15, { id:"breakout_ready", label:"Near Resistance Level" }), "RELIANCE 15-minute Near Resistance Level. Filter result, check the chart.");
  assert.equal(eventKey("NIFTY", 5, { id:"doji", t:123 }), "NIFTY|5|doji|123");
});

test("old candles never alert", function(){
  var t0 = OPEN;
  assert.ok(isFresh(t0, 5, t0 + 6 * 60000));
  assert.ok(!isFresh(t0, 5, t0 + 60 * 60000));
});

test("smart watchlist: 2 stocks free, Pro unlimited", function(){
  assert.equal(FREE_LIMIT, 2);
  assert.ok(canAdd([], false)); assert.ok(canAdd(["A"], false)); assert.ok(!canAdd(["A", "B"], false));
  assert.ok(canAdd(["A", "B", "C"], true));
  assert.deepEqual(activeSmart(["A", "B", "C"], false), ["A", "B"]);
  assert.deepEqual(activeSmart(["A", "B", "C"], true), ["A", "B", "C"]);
});

test("scanner uses only real feed fields and offers no simulated scans", function(){
  var ids = SCANS.map(function(s){ return s.id; });
  ["vwap", "macd", "supertrend", "orb", "delivery", "swing"].forEach(function(x){ assert.ok(ids.indexOf(x) < 0, x); });
  var feed = {
    results:[{ sym:"TCS", tags:["breakout", "volspike"], priorHigh:3500, priorLow:3300, volRatio:2.1 }],
    movers:[
      { sym:"TCS", ltp:3550, chgPct:2.5, gapPct:0.8, rsi14:72, high52:3600, low52:2900, ema20:3400, ema50:3350, ema20Prev:3340, ema50Prev:3352 },
      { sym:"INFY", ltp:1500, chgPct:-0.4, gapPct:-0.1, rsi14:45, high52:2000, low52:1480, ema20:1520, ema50:1550, ema20Prev:1521, ema50Prev:1549 }
    ]
  };
  assert.deepEqual(runScan("breakout", feed).map(function(r){ return r.sym; }), ["TCS"]);
  assert.deepEqual(runScan("volume", feed).map(function(r){ return r.sym; }), ["TCS"]);
  assert.deepEqual(runScan("gapup", feed).map(function(r){ return r.sym; }), ["TCS"]);
  assert.deepEqual(runScan("rsi", feed).map(function(r){ return r.sym; }), ["TCS"]);
  assert.deepEqual(runScan("emacross", feed).map(function(r){ return r.sym; }), ["TCS"]);
  assert.deepEqual(runScan("low52", feed).map(function(r){ return r.sym; }), ["INFY"]);
  assert.deepEqual(runScan("high52", feed).map(function(r){ return r.sym; }), ["TCS"]);
  assert.equal(runScan("breakout", { results:[], movers:[] }).length, 0);
});

test("zones: resistance above and support below the price, none without enough candles", function(){
  var c = [];
  for(var i = 0; i < 120; i++){
    var base = 100 + 10 * Math.sin(i / 6);
    c.push({ t:DAY + i * 86400000, o:base, h:base + 1, l:base - 1, c:base + 0.2, v:1000 });
  }
  var z = supplyDemandZones(c, 100, { k:3, max:3 });
  assert.ok(z.ok);
  z.resistance.forEach(function(x){ assert.ok(x.high >= 100); });
  z.support.forEach(function(x){ assert.ok(x.low <= 100); });
  assert.equal(supplyDemandZones(c.slice(0, 5), 100).ok, false);
});

test("cap badge and pivots", function(){
  assert.equal(capCategory(150000), "Large Cap"); assert.equal(capCategory(40000), "Mid Cap"); assert.equal(capCategory(5000), "Small Cap");
  assert.equal(capCategory(null), null); assert.equal(formatCr(null), null);
  var p = floorPivots(110, 90, 100);
  assert.equal(p.p, 100); assert.equal(p.r1, 110); assert.equal(p.s1, 90);
});

test("RSS parsing, stock keywords and matching", function(){
  var xml = "<rss><channel><item><title>Reliance Industries shares rise - Mint</title><link>https://example.com/a</link><pubDate>Thu, 10 Dec 2026 10:00:00 +0530</pubDate></item>" +
    "<item><title><![CDATA[Nifty ends flat]]></title><link>https://example.com/b</link><pubDate>Thu, 10 Dec 2026 11:00:00 +0530</pubDate></item></channel></rss>";
  var items = parseRss(xml, "Test", 10);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, "Reliance Industries shares rise - Mint");
  var keys = stockKeywords("RELIANCE", "Reliance Industries");
  assert.ok(mentionsStock(items[0].title, keys));
  assert.ok(!mentionsStock(items[1].title, keys));
  var m = mergeItems([items, items], 10);
  assert.equal(m.length, 2); assert.equal(m[0].title, "Nifty ends flat");
});

test("market cap fallback parser reads only a clean INR value", function(){
  assert.equal(Math.round(parseGoogleMcap("<div>Market cap</div><div class=x>17.38T INR</div>") / 1e7), 1738000);
  assert.equal(parseGoogleMcap("<div>Market cap</div><div>-</div>"), null);
  assert.equal(parseGoogleMcap(null), null);
});
