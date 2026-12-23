import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { filterIndianMarketNews, isIndianMarketNews } from "../api/_lib/newsScope.js";
import { signalsFor, matrixRows, filterMatrix, chipCounts, MATRIX_CHIPS, runScan } from "../src/screens/scannerModel.js";
import { indexZones, volatilityAlerts, breadthSummary, searchSymbols } from "../src/state/guardianModel.js";
import { summarizeChain, pcrCalc, oiBuilders, atmIv, chainUsable } from "../src/state/optionsModel.js";
import { nseSessionOpen } from "../src/state/liveFeeds.js";

// ---- news scope ----
test("market news keeps Indian share-market stories and drops global / commodity / crypto ones", function(){
  var keep = [
    { title:"Nifty ends above 26,000 as banks rally", link:"https://x.com/markets/stocks/news/a" },
    { title:"GAIL announces interim dividend, record date fixed", link:"https://x.com/a" },
    { title:"FIIs sell Rs 2,000 crore, DIIs buy", link:"https://x.com/b" },
    { title:"Agrum IPO subscribed 3 times on day 2", link:"https://x.com/c" }
  ];
  var drop = [
    { title:"Gold and silver prices jump", link:"https://x.com/commodities/news/g" },
    { title:"Nasdaq hits record as Nvidia climbs", link:"https://x.com/d" },
    { title:"Bitcoin crosses new high", link:"https://x.com/e" },
    { title:"Wall Street closes higher", link:"https://x.com/markets/us-stocks/f" }
  ];
  keep.forEach(function(i){ assert.ok(isIndianMarketNews(i), i.title); });
  drop.forEach(function(i){ assert.ok(!isIndianMarketNews(i), i.title); });
  assert.equal(filterIndianMarketNews(keep.concat(drop)).length, keep.length);
});

// ---- signal matrix ----
var M = {
  movers:[
    { sym:"TCS", ltp:110, prevClose:100, chgPct:10, volRatio:3.2, gapPct:1, ema20:105, ema20Prev:101, ema50:100, ema50Prev:102, rsi14:65, high52:111, low52:60 },
    { sym:"INFY", ltp:61, prevClose:62, chgPct:-1.6, volRatio:0.8, gapPct:0, ema20:65, ema20Prev:64, ema50:70, ema50Prev:70, rsi14:35, high52:100, low52:60 },
    { sym:"ITC", ltp:400, prevClose:400, chgPct:0, volRatio:1, gapPct:0, ema20:395, ema20Prev:394, ema50:390, ema50Prev:389, rsi14:55, high52:500, low52:300 }
  ],
  results:[ { sym:"TCS", tags:["breakout", "volspike"], priorHigh:105, volRatio:3.2 } ]
};
test("signal badges use only feed fields", function(){
  var hit = { TCS:M.results[0] };
  var labels = signalsFor(M.movers[0], hit).map(function(s){ return s.label; });
  ["15D BREAKOUT", "VOL 3.2x", "GAP UP +1%", "20 EMA CROSS", "EMA 20/50 CROSS UP", "RSI > 60", "NEAR 52W HIGH", "MOMENTUM +10%", "UPTREND"].forEach(function(l){ assert.ok(labels.indexOf(l) >= 0, l + " in " + labels.join("|")); });
  var inf = signalsFor(M.movers[1], hit).map(function(s){ return s.label; });
  assert.ok(inf.indexOf("RSI < 40") >= 0 && inf.indexOf("NEAR 52W LOW") >= 0);
  assert.deepEqual(signalsFor(M.movers[2], hit).map(function(s){ return s.label; }), ["UPTREND"]);
});
test("matrix lists every scanned stock, most signals first, and chips filter with any / all", function(){
  var rows = matrixRows(M);
  assert.deepEqual(rows.map(function(r){ return r.sym; }), ["TCS", "INFY", "ITC"]);
  assert.equal(filterMatrix(rows, [], "any").length, 3);
  assert.deepEqual(filterMatrix(rows, ["breakout", "low52"], "any").map(function(r){ return r.sym; }), ["TCS", "INFY"]);
  assert.deepEqual(filterMatrix(rows, ["breakout", "trend"], "all").map(function(r){ return r.sym; }), ["TCS"]);
  var n = chipCounts(rows);
  assert.equal(n.trend, 2); assert.equal(n.breakout, 1);
  assert.equal(MATRIX_CHIPS.length, 11);
  assert.deepEqual(runScan("breakout", M).map(function(r){ return r.sym; }), ["TCS"]);
});
test("Scanner screen is one matrix with chips, not 11 tabs", function(){
  var s = fs.readFileSync("src/screens/Scanner.jsx", "utf8");
  assert.ok(s.indexOf("Live Scanner Results") >= 0 && s.indexOf("MATRIX_CHIPS") >= 0 && s.indexOf("useLiveScanner") >= 0);
  assert.ok(s.indexOf("fetch(") < 0, "Scanner must use the shared store");
});

// ---- guardian ----
test("index zones come from prior-day high / low / close", function(){
  var z = indexZones({ prevHigh:110, prevLow:90, prevClose:100, ltp:101, prevDate:"2026-12-11" }, 112);
  assert.equal(z.pivot, 100); assert.equal(z.r1, 110); assert.equal(z.s1, 90);
  assert.deepEqual(z.rejection, { low:110, high:110 });
  assert.ok(z.live && /breakout/.test(z.position));
  assert.ok(/CPR/.test(indexZones({ prevHigh:110, prevLow:90, prevClose:100 }, 100).position));
  assert.equal(indexZones({ prevHigh:null, prevLow:90, prevClose:100 }, 100), null);
  assert.equal(indexZones({ prevHigh:110, prevLow:90, prevClose:100 }, null).price, null);
});
test("volatility alerts, breadth summary and instant search", function(){
  var a = volatilityAlerts({ ltp:21.5, chgPct:7 }, M.movers, 8);
  assert.ok(/high volatility/.test(a[0].text) && /jumped 7%/.test(a[1].text));
  assert.ok(a.some(function(x){ return x.sym == "TCS"; }));
  assert.deepEqual(volatilityAlerts(null, [], 8), []);
  var b = breadthSummary({ adv:30, dec:15, unch:5, total:50 }, [{ sym:"IT", chgPct:1.2 }, { sym:"BANK", chgPct:-0.4 }]);
  assert.equal(b.ratio, 2); assert.equal(b.tone, "up"); assert.equal(b.best.sym, "IT"); assert.equal(b.worst.sym, "BANK");
  assert.equal(breadthSummary(null, []), null);
  assert.deepEqual(searchSymbols("t", M.movers).map(function(m){ return m.sym; }), ["TCS", "ITC"]);
  assert.deepEqual(searchSymbols("", M.movers), []);
});

// ---- options ----
test("options summary uses the real chain only, and the PCR calculator works on typed numbers", function(){
  assert.equal(summarizeChain({ status:"UNAVAILABLE", message:"Invalid or expired Dhan access token." }), null);
  assert.equal(summarizeChain(null), null);
  var oc = { status:"LIVE", expiry:"2026-12-16", updated:"2026-12-12T06:00:00Z", underlyingLtp:26010, atmStrike:26000, pcrOi:1.31, maxPain:25900,
    highestCallOi:{ strike:26500, oi:9000000 }, highestPutOi:{ strike:25500, oi:8000000 },
    strikes:[ { strike:26000, ce:{ oi:500, previousOi:200, iv:12 }, pe:{ oi:900, previousOi:100, iv:14 } }, { strike:26100, ce:{ oi:300, previousOi:350, iv:11 }, pe:null } ] };
  assert.ok(chainUsable(oc));
  var s = summarizeChain(oc);
  assert.equal(s.maxPain, 25900); assert.equal(s.pcr, 1.31); assert.equal(s.callWall.strike, 26500); assert.equal(s.putWall.strike, 25500);
  assert.equal(s.atmIv, 13);
  assert.deepEqual(oiBuilders(oc.strikes, 3).map(function(b){ return b.strike + b.side; }), ["26000PE", "26000CE"]);
  assert.equal(atmIv({ atmStrike:1, strikes:[] }), null);
  assert.deepEqual(pcrCalc("120", "100"), { pcr:1.2, label:"Neutral" });
  assert.equal(pcrCalc("150", "100").label, "Bullish");
  assert.equal(pcrCalc("", "100"), null); assert.equal(pcrCalc("10", "0"), null);
});
test("Home options widget and Guardian add no order buttons and no fixed sample numbers", function(){
  ["src/screens/Guardian.jsx"].forEach(function(f){
    var s = fs.readFileSync(f, "utf8");
    assert.ok(!/Buy now|Sell now|Place order|placeOrder/i.test(s), f);
    assert.ok(s.indexOf("Data unavailable") >= 0, f + " needs an honest empty state");
    assert.ok(!/GuardianData|Math\.random/.test(s), f);
  });
  assert.ok(fs.readFileSync("src/screens/Guardian.jsx", "utf8").indexOf("being rebuilt") < 0);
});

// ---- shared data + layout ----
test("one shared market feed and full-width pro screens", function(){
  var app = fs.readFileSync("src/App.jsx", "utf8");
  // Dec 23: the ONE store sits at the app root, outside the header ticker and every screen.
  assert.ok(app.indexOf("<MarketDataProvider>") >= 0);
  assert.ok(app.indexOf("useMarketMood") < 0, "App starts no second feed");
  assert.ok(/tab!="scan" && tab!="optionsintelpro" && tab!="guardian"/.test(app));
  ["src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx", "src/screens/Guardian.jsx"].forEach(function(f){
    var s = fs.readFileSync(f, "utf8");
    assert.ok(s.indexOf("useSharedMood()") >= 0, f);
    assert.ok(s.indexOf("useHomeData") < 0, f + " must not start a second feed");
  });
  var home = fs.readFileSync("src/screens/home/hooks/useScannerData.js", "utf8");
  assert.ok(home.indexOf("useLiveScanner") >= 0 && home.indexOf("fetch(") < 0);
});
test("NSE session window in IST", function(){
  assert.equal(nseSessionOpen(new Date("2026-12-14T05:00:00Z")), true);   // Mon 10:30 IST
  assert.equal(nseSessionOpen(new Date("2026-12-14T11:00:00Z")), false);  // Mon 16:30 IST
  assert.equal(nseSessionOpen(new Date("2026-12-12T05:00:00Z")), false);  // Saturday
});
test("new files follow the repo rules", function(){
  ["api/_lib/newsScope.js", "src/state/liveFeeds.js", "src/state/sharedMood.js", "src/state/guardianModel.js", "src/state/optionsModel.js",
   "src/hooks/useOptionChainSnapshot.js", "src/components/IndexStrip.jsx", "src/components/MarketNewsTicker.jsx", "src/screens/home/HomeBreadthSplit.jsx",
   "src/screens/home/ProHomeTerminal.jsx", "src/screens/Scanner.jsx",
   "src/screens/Guardian.jsx", "src/screens/scannerModel.js", "src/screens/home/EquityHomeMobile.jsx", "src/screens/home/HomeBreadthBar.jsx"].forEach(function(f){
    var s = fs.readFileSync(f, "utf8");
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("`") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
    assert.ok(s.length <= 14500, f + " is " + s.length + " bytes");
  });
});
