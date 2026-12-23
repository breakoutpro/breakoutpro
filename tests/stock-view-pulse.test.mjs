// Dec 21 (his ask): Home text cuts + one-screen stock view.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pulseStrip } from "../src/screens/home/homePulseModel.js";
import { optionsPulseCells, healthCells, underlyingOf, priorDayLines } from "../src/screens/stock/stockPulseModel.js";
import { parseYahooFundamentals, parseHoldings } from "../api/_lib/fundamentals.js";

function read(f){ return fs.readFileSync(f, "utf8"); }

test("AI Market Pulse: short labels and short lines, no ellipsis", function(){
  var cells = pulseStrip({ ltp:25660.25, chgPct:-0.65 }, [], { state:"live", data:{ fii:{ net:-9429.6 }, dii:{ net:5123.4 } } }, { pcr:0.93 });
  assert.deepEqual(cells.map(function(x){ return x.label; }), ["NIFTY BIAS", "FII / DII", "PCR"]);
  assert.deepEqual(cells[0].subs, ["-0.65%"]);
  assert.equal(cells[1].value, "FII -9,429.60 cr");
  assert.deepEqual(cells[1].subs, ["DII +5,123.40 cr"]);
  var src = read("src/screens/home/HomeMarketPulse.jsx");
  assert.ok(src.indexOf("textOverflow") < 0, "no ellipsis in the pulse strip");
  assert.ok(src.indexOf("PHONE_COLS") > 0);
});

test("Swing card header reads Bullish Swing Picks (Dec 22 launch name)", function(){
  assert.ok(read("src/screens/home/HomeSwingCard.jsx").indexOf('title="Bullish Swing Picks"') > 0);
});

test("chart has one-tap CPR, PDH/PDL, VWAP, EMA 20, EMA 50 chips", async function(){
  var q = read("src/components/chart/QuickToggles.jsx");
  ["cpr", "pdhl", "vwap", "ema20", "ema50"].forEach(function(k){ assert.ok(q.indexOf('key:"' + k + '"') > 0, k); });
  var pc = read("src/components/ProChart.jsx");
  assert.ok(pc.indexOf("props.quick && !compact ? <QuickToggles") > 0);
  assert.ok(pc.indexOf('l.group == "pdhl" && !r.ind.pdhl') > 0);
  // Dec 23: one shared chart (ScalperChart = ProChart quick + prior-day lines) on both screens.
  assert.ok(read("src/components/ScalperChart.jsx").indexOf("quick={true}") > 0);
  assert.ok(read("src/screens/StockRange.jsx").indexOf("<ScalperChart") > 0);
  assert.ok(read("src/screens/ScalperMode.jsx").indexOf("<ScalperChart") > 0);
});

test("prior-day lines carry chip groups", function(){
  var c = { blue:"b", up:"u", down:"d" };
  var l = priorDayLines({ cpr:{ tc:101, pivot:100, bc:99, r1:103, s1:97 }, prevHigh:104, prevLow:96 }, c);
  assert.equal(l.filter(function(x){ return x.group == "cpr"; }).length, 5);
  assert.deepEqual(l.filter(function(x){ return x.group == "pdhl"; }).map(function(x){ return x.label; }), ["PDH", "PDL"]);
  assert.deepEqual(priorDayLines(null, c), []);
});

test("options pulse cells from a chain summary", function(){
  var cells = optionsPulseCells({ spot:1400, maxPain:1400, pcr:0.876, putWall:{ strike:1380, oi:2500000 }, callWall:{ strike:1450, oi:31000000 } });
  assert.deepEqual(cells.map(function(x){ return x.value; }), ["1,400", "0.88", "1,380", "1,450"]);
  assert.equal(cells[2].sub, "Highest Put 25.0 L OI below price");
  assert.equal(cells[3].sub, "Highest Call 3.10 Cr OI above price");
  optionsPulseCells(null).forEach(function(x){ assert.equal(x.value, null); });
  assert.equal(underlyingOf("NIFTY-25600-CE"), "NIFTY");
  assert.equal(underlyingOf("RELIANCE"), "RELIANCE");
});

test("fundamental health cells", function(){
  var cells = healthCells({ capCategory:"Large Cap", marketCapText:"Rs 19.50 L Cr" },
    { roe:9.12, debtToEquity:0.35, holding:{ asOf:"2026-09-30", promoter:50.1, promoterChg:-0.12, fii:19.2, fiiChg:0.4 } });
  assert.deepEqual(cells.map(function(x){ return x.value; }), ["Large Cap", "9.1%", "0.35", "Promoter -0.12 pts"]);
  assert.equal(cells[3].sub, "FII +0.40 pts | 2026-09-30");
  healthCells(null, null).forEach(function(x){ assert.equal(x.value, null); });
});

test("fundamentals parsers never invent values", function(){
  assert.deepEqual(parseYahooFundamentals({ financialData:{ returnOnEquity:{ raw:0.0912 }, debtToEquity:{ raw:35.4 } } }), { roe:9.12, debtToEquity:0.35 });
  assert.deepEqual(parseYahooFundamentals(null), { roe:null, debtToEquity:null });
  var h = parseHoldings([
    { date:"30-SEP-2026", pr_and_prgrp:"50.10", public_val:"49.90" },
    { date:"30-JUN-2026", pr_and_prgrp:"50.22", public_val:"49.78" }
  ]);
  assert.equal(h.promoter, 50.1);
  assert.equal(h.promoterChg, -0.12);
  assert.equal(h.fii, null);
  assert.equal(h.fiiChg, null);
  assert.equal(parseHoldings([]), null);
});

test("option chain backend accepts F&O stocks", function(){
  var m = read("api/market.js");
  assert.ok(m.indexOf('var STOCK_SEGS = ["NSE_EQ", "NSE_FNO"]') > 0);
  assert.ok(m.indexOf("dhan.getOptionChainResult(symbol, expiry, under)") > 0);
  assert.ok(m.indexOf('action == "fundamentals"') > 0);
});

test("new files keep the house rules", function(){
  ["src/components/chart/QuickToggles.jsx", "src/screens/stock/StockOptionsPulse.jsx", "src/screens/stock/StockHealth.jsx",
   "src/screens/stock/stockPulseModel.js", "api/_lib/fundamentals.js"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf(String.fromCharCode(96)) < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ASCII");
    assert.ok(s.length < 14000, f + " size");
  });
});

test("Dec 22: support never above the price, resistance never below it", function(){
  // Live RELIANCE Dec 21: price 1235.5, whole-chain Put OI wall at 1400 (above the price).
  var s = { spot:1235.5, putWall:{ strike:1400, oi:4021500 }, callWall:{ strike:1350, oi:15873000 },
    putSupport:{ strike:1200, oi:3100000 }, callResistance:{ strike:1350, oi:15873000 } };
  var cells = optionsPulseCells(s);
  assert.equal(cells[2].value, "1,200");
  assert.equal(cells[3].value, "1,350");
  // An older saved summary without the side fields: a wall on the wrong side is not shown.
  var old = optionsPulseCells({ spot:1235.5, putWall:{ strike:1400, oi:4021500 }, callWall:{ strike:1350, oi:15873000 } });
  assert.equal(old[2].value, null);
  assert.equal(old[3].value, "1,350");
  var m = fs.readFileSync("api/market.js", "utf8");
  assert.ok(m.indexOf('supportPutOi: sideWall(strikesFull, "pe", underlyingLtp)') > 0);
  assert.ok(m.indexOf('if(side == "pe" ? s.strike > ltp : s.strike < ltp) return;') > 0);
  assert.ok(fs.readFileSync("src/state/optionsModel.js", "utf8").indexOf("putSupport:") > 0);
});
