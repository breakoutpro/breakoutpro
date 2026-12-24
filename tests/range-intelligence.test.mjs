// Range Intelligence (Dec 22): 3-month range maths, rejection / bounce counts, sector badge,
// Telugu / Hindi / English summary, Scanner mini candle tags, and the routing that replaced the
// old 360 view. Run: node --test tests/range-intelligence.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyzeRange, rangeStatus, countRejections, countBounces, STATUS_LABEL } from "../src/utils/rangeIntel.js";
import { rangeSummary, rupees } from "../src/screens/range/rangeLang.js";
import { latestCandleTag, rangeBreakCandle, miniCandles, toOhlc, patternLabel } from "../src/utils/miniPattern.js";
import { sectorIndexesOf, SECTOR_STOCKS } from "../api/_lib/sectorMembers.js";
import { sectorInfo } from "../api/_lib/stockProfile.js";

function read(rel){ return fs.readFileSync(new URL("../" + rel, import.meta.url), "utf8"); }
var DAY = 86400000, T0 = Date.UTC(2026, 3, 1);

// 9 months of a slow climb, then about 3 months of a box between ~1285 and ~1395 that turns at the
// top and bottom 4 times each.
function boxed(){
  var cs = [], p = 1000, t = T0;
  for(var i = 0; i < 180; i++){ p += 1.6; t += DAY; cs.push({ t:t, o:p - 2, h:p + 5, l:p - 6, c:p, v:1 }); }
  for(var j = 0; j < 64; j++){
    t += DAY * 1.4;
    var mid = 1340 + 55 * Math.sin(((j % 16) / 16) * 2 * Math.PI);
    var o = mid - 3, c = mid + 2;
    cs.push({ t:t, o:o, h:Math.max(o, c) + 6, l:Math.min(o, c) - 6, c:c, v:1 });
  }
  return cs;
}

test("3-month box: high, low, range %, position and status come from the candles", function(){
  var r = analyzeRange(boxed());
  assert.equal(r.ok, true);
  assert.ok(r.high > 1390 && r.high < 1410, "high " + r.high);
  assert.ok(r.low > 1270 && r.low < 1290, "low " + r.low);
  assert.equal(r.rangePct, Math.round(((r.high - r.low) / r.low) * 1000) / 10);
  assert.ok(r.posPct >= 0 && r.posPct <= 100);
  assert.equal(r.status.key, "tight");
  assert.equal(r.statusLabel, "Tight Range-Bound");
  assert.ok(r.sessions >= 30 && r.sessions <= 70);
});

test("rejections and bounces count separate touches of the zone", function(){
  var r = analyzeRange(boxed());
  assert.equal(r.resistance.length >= 1, true);
  assert.equal(r.support.length >= 1, true);
  assert.equal(r.resistance[0].count, 4);
  assert.equal(r.support[0].count, 4);
  assert.ok(r.resistance[0].level >= r.ltp * 0.99, "resistance at or above the price");
  assert.ok(r.support[0].level <= r.ltp * 1.01, "support at or below the price");
  // two touching days in a row count once
  var cs = [{ t:1, h:105, l:99, c:100 }, { t:2, h:105.5, l:99, c:100 }, { t:3, h:101, l:95, c:96 }, { t:4, h:104.8, l:99, c:100 }];
  assert.equal(countRejections(cs, 104, 106, 1).count, 2);
  var bs = [{ t:1, h:110, l:95.2, c:100 }, { t:2, h:110, l:95.1, c:101 }, { t:3, h:110, l:99, c:105 }, { t:4, h:110, l:95.5, c:100 }];
  assert.equal(countBounces(bs, 94, 96, 1).count, 2);
});

test("status rules: Trending beats Near Breakout, edges and wide ranges", function(){
  assert.equal(rangeStatus({ rangePct:22, chg3m:18, distHighPct:0.5, distLowPct:20 }).key, "trending");
  assert.equal(rangeStatus({ rangePct:22, chg3m:-18, distHighPct:20, distLowPct:0.5 }).dir, "down");
  assert.deepEqual(rangeStatus({ rangePct:10, chg3m:2, distHighPct:1.2, distLowPct:9 }), { key:"near_breakout", edge:"high" });
  assert.deepEqual(rangeStatus({ rangePct:10, chg3m:-2, distHighPct:9, distLowPct:2 }), { key:"near_breakout", edge:"low" });
  assert.equal(rangeStatus({ rangePct:12, chg3m:1, distHighPct:6, distLowPct:6 }).key, "tight");
  assert.equal(rangeStatus({ rangePct:30, chg3m:3, distHighPct:12, distLowPct:14 }).key, "range");
  assert.deepEqual(Object.keys(STATUS_LABEL), ["tight", "range", "near_breakout", "trending"]);
});

test("too few candles is an honest unavailable, never a guess", function(){
  var r = analyzeRange(boxed().slice(-10));
  assert.equal(r.ok, false);
  assert.equal(r.reason, "insufficient_history");
  assert.equal(analyzeRange([]).ok, false);
});

test("sector badge: NSE sector index first, then Yahoo's sector, else null", function(){
  assert.deepEqual(sectorIndexesOf("SUNPHARMA"), ["Nifty Pharma"]);
  assert.deepEqual(sectorIndexesOf("SBIN"), ["Nifty Bank", "Nifty PSU Bank"]);
  assert.deepEqual(sectorIndexesOf("NOPE"), []);
  assert.equal(sectorInfo("SUNPHARMA", null).indexes[0], "Nifty Pharma");
  assert.equal(sectorInfo("XYZ", { sector:"Healthcare", industry:"Drug Manufacturers" }).sector, "Healthcare");
  assert.equal(sectorInfo("XYZ", null), null);
  assert.ok(read("api/scanner-data.js").indexOf('import { SECTOR_STOCKS } from "./_lib/sectorMembers.js";') > 0, "one shared list");
  assert.ok(SECTOR_STOCKS.PHARMA.indexOf("CIPLA") >= 0);
});

test("summary in Telugu, Hindi and English uses only the real numbers", function(){
  var r = { ok:true, low:1276, high:1403, rangePct:10, ltp:1355.4, posPct:62, status:{ key:"near_breakout", edge:"high" }, distHighPct:2.1, chg3m:4,
    resistance:[{ level:1400, count:4 }], support:[{ level:1280, count:3 }] };
  ["en", "te", "hi"].forEach(function(l){
    var lines = rangeSummary(r, "SUNPHARMA", l);
    assert.equal(lines.length, 5, l);
    var all = lines.join(" ");
    ["1,276", "1,403", "1,400", "1,280", "2.1", "SUNPHARMA"].forEach(function(x){ assert.ok(all.indexOf(x) >= 0, l + " has " + x); });
    assert.ok(all.indexOf("{") < 0, l + " has no unfilled slot");
  });
  assert.ok(rangeSummary(r, "X", "te")[2].indexOf("\u0c38\u0c3e\u0c30\u0c4d\u0c32\u0c41") > 0, "Telugu text");
  assert.ok(rangeSummary(r, "X", "hi")[2].indexOf("\u092c\u093e\u0930") > 0, "Hindi text");
  assert.deepEqual(rangeSummary({ ok:false }, "X", "en"), []);
  var none = rangeSummary(Object.assign({}, r, { resistance:[], support:[] }), "X", "en");
  assert.ok(none[2].indexOf("No resistance") == 0 && none[3].indexOf("No support") == 0);
  assert.equal(rupees(1355.4), "1,355");
  assert.equal(rupees(85.456), "85.46");
});

test("scanner mini candles: last 5 candles and a pattern tag on the latest candle", function(){
  var rows = [];
  for(var i = 0; i < 20; i++) rows.push({ open:100 + (i % 3), high:104 + (i % 3), low:98 + (i % 3), close:101 + (i % 3) });
  rows.push({ open:103, high:112, low:102.5, close:111.5 });
  var cs = toOhlc(rows);
  assert.equal(miniCandles(cs, 5).length, 5);
  assert.deepEqual(miniCandles(cs, 5)[4], [103, 112, 102.5, 111.5]);
  assert.equal(rangeBreakCandle(cs).name, "Breakout Candle");
  assert.equal(latestCandleTag(cs).label, "Breakout Candle");
  // a clean hammer after a fall
  var fall = [];
  for(var j = 0; j < 10; j++){ var b = 200 - j * 4; fall.push({ o:b, h:b + 1, l:b - 5, c:b - 4 }); }
  fall.push({ o:160, h:160.6, l:150, c:160.4 });
  var tag = latestCandleTag(fall);
  assert.ok(tag && tag.label, "pattern found");
  assert.equal(patternLabel("Bullish Engulfing"), "Engulfing (Up)");
  assert.equal(patternLabel("Bearish Harami"), "Harami (Down)");
  assert.equal(latestCandleTag([]), null);
});

test("scanner rows carry the mini candles and the Scanner shows them", function(){
  var api = read("api/scanner-data.js");
  assert.ok(api.indexOf("mini: miniCandles(ohlc, 5)") > 0 && api.indexOf("candleTag: latestCandleTag(ohlc)") > 0);
  assert.ok(read("src/screens/scannerModel.js").indexOf("candleTag:m.candleTag || null") > 0);
  var sc = read("src/screens/Scanner.jsx");
  assert.ok(sc.indexOf("<MiniCandles mini={r.mini} tag={r.candleTag}/>") > 0);
  assert.ok(sc.indexOf("Tap any stock for Range Intelligence") > 0);
});

test("every stock tap and the search open Range Intelligence; the old 360 view is gone", function(){
  var app = read("src/App.jsx");
  assert.ok(!fs.existsSync(new URL("../src/screens/StockIntel360.jsx", import.meta.url)));
  assert.ok(app.indexOf("StockIntel360") < 0 && app.indexOf("stock360") < 0 && app.indexOf("open360") < 0);
  assert.ok(app.indexOf('tab=="rangeintel" ? <StockRange stock={rangeStock}') > 0);
  assert.ok(app.indexOf('tab=="mtfcandles" ? <MultiTfStation') > 0);
  assert.ok(app.indexOf("onSelect={function(s){setSelectedStock(s);openRange(s);}}") > 0, "search screen");
  assert.ok(app.indexOf("function onSelectStock(s){ setSelectedStock(s); openRange(s); }") > 0, "desktop header search");
  assert.ok(app.indexOf("<ScannerScreen onStock={openRange}") > 0, "Live Scanner");
  assert.ok(app.indexOf("<BreakoutScanner onStock={openRange}") > 0, "Breakout scanner");
  assert.ok(read("src/screens/BreakoutScanner.jsx").indexOf("props.onStock({ sym:r.sym })") > 0);
  assert.ok(read("src/screens/home/HomeHub.jsx").indexOf("<HomeSignalRows scan={scan} onStock={openRange}") > 0, "Home breakout rows");
  assert.ok(read("src/screens/Markets.jsx").indexOf("onClick={function(){openStock(s);}}") > 0 && read("src/screens/Scanner.jsx").indexOf("onClick={function(){ open(r.sym); }}") > 0, "flat rows open Range Intelligence");
  var v = read("src/screens/StockRange.jsx") + read("src/screens/range/RangeParts.jsx");
  ["3-Month Range Bound Analyzer", "Price Rejection & Bounce Counter", "Range Summary", "SectorTags", "CapTag"].forEach(function(s){ assert.ok(v.indexOf(s) > 0, s); });
});

test("new files keep the house rules (ASCII only, no triple equals, no backticks, no Bullish)", function(){
  ["src/utils/rangeIntel.js", "src/utils/miniPattern.js", "src/screens/range/rangeLang.js", "src/screens/range/RangeParts.jsx",
   "src/screens/StockRange.jsx", "src/components/MiniCandles.jsx", "api/_lib/sectorMembers.js"].forEach(function(f){
    var s = read(f);
    assert.ok(/^[\x00-\x7F]*$/.test(s), f + " ASCII");
    assert.ok(s.indexOf("===") < 0 && s.indexOf("!==") < 0, f + " no triple equals");
    assert.ok(s.indexOf(String.fromCharCode(96)) < 0, f + " no backtick");
  });
  var ui = read("src/screens/StockRange.jsx") + read("src/screens/range/RangeParts.jsx") + read("src/components/MiniCandles.jsx");
  assert.ok(!/Bullish|Bearish|\bbuy now\b|\btarget price\b|stop ?loss/i.test(ui.split("\n").filter(function(l){ return !/^\s*\/\//.test(l); }).join("\n")));
});
