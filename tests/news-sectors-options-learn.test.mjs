// Tests for the Dec 15 upgrade: chart indicators, sector model, news reader order,
// FII / DII parsing, OI buildup, payoff analyzer and the Learn modules.
// Rules: no backtick, no triple-equals, ASCII only.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { emaSeries, rsiSeries, vwapSeries } from "../src/market/proChartModel.js";
import { rotationQuadrant, rotationRows, sortStocks, statusCounts } from "../src/state/sectorModel.js";
import { parseFiiDii } from "../api/_lib/fiiDii.js";
import { parseFiiDiiBody, fmtCr, flowSummary } from "../src/state/fiiDiiModel.js";
import { classifyBuildup, buildupRows, buildupTotals, payoffStats, payoffAt, presetLegs, chainPremium, strikeStep, LOT_SIZE } from "../src/state/optionsAnalytics.js";
import { markLesson, markQuiz, modulePercent, scoreQuiz } from "../src/learn/learnProgress.js";
import PRICE from "../src/learn/priceaction.js";
import SCALP from "../src/learn/scalping.js";
import GREEKS from "../src/learn/greeks.js";
import RISK from "../src/learn/risk.js";

function candles(n){ var out = []; for(var i = 0; i < n; i++){ var c = 100 + i; out.push({ t:1700000000 + i * 60, o:c, h:c + 1, l:c - 1, c:c, v:1000 }); } return out; }

test("EMA, RSI and VWAP series are computed from the candles", function(){
  var cs = candles(60);
  var e = emaSeries(cs, 20);
  assert.ok(e.length > 0 && e[e.length - 1].v < cs[cs.length - 1].c);
  var r = rsiSeries(cs, 14);
  assert.equal(Math.round(r[r.length - 1].v), 100);
  assert.ok(vwapSeries(cs).length > 0);
});

test("sector rotation quadrants follow strength and momentum", function(){
  assert.equal(rotationQuadrant(2, 1), "leading");
  assert.equal(rotationQuadrant(2, -1), "weakening");
  assert.equal(rotationQuadrant(-2, -1), "lagging");
  assert.equal(rotationQuadrant(-2, 1), "improving");
  var rows = rotationRows([{ name:"IT", chg1w:3, chg1m:5 }, { name:"BANK", chg1w:-1, chg1m:-2 }], { chg1w:1, chg1m:1 });
  assert.equal(rows[0].quadrant, "leading");
  var st = sortStocks([{ sym:"B", status:"range", chgPct:1 }, { sym:"A", status:"breakout", chgPct:-1 }], "status");
  assert.equal(st[0].sym, "A");
  assert.equal(statusCounts([{ status:"breakout" }, { status:"breakout" }]).breakout, 2);
});

test("FII / DII rows from NSE parse to buy, sell and net; failures show no numbers", function(){
  var p = parseFiiDii([{ category:"DII **", date:"12-Dec-2026", buyValue:"14,250.10", sellValue:"12,100.00", netValue:"2,150.10" }, { category:"FII/FPI *", date:"12-Dec-2026", buyValue:"11,000", sellValue:"13,500.5", netValue:"-2,500.5" }]);
  assert.equal(p.fii.net, -2500.5);
  assert.equal(p.dii.buy, 14250.1);
  assert.equal(parseFiiDii([]), null);
  assert.equal(parseFiiDiiBody({ ok:false, reason:"nse_http_403" }).state, "unavailable");
  assert.equal(parseFiiDiiBody({ ok:false }).data, null);
  assert.equal(fmtCr(-2500.5, true), "-2,500.50");
  assert.equal(fmtCr(null), "--");
  assert.equal(flowSummary({ net:-2500 }, { net:2150 }), "FIIs sold more than DIIs bought.");
});

test("OI buildup uses price change and OI change", function(){
  assert.equal(classifyBuildup(5, 100), "long_buildup");
  assert.equal(classifyBuildup(5, -100), "short_covering");
  assert.equal(classifyBuildup(-5, 100), "short_buildup");
  assert.equal(classifyBuildup(-5, -100), "long_unwinding");
  assert.equal(classifyBuildup(0, 100), null);
  var rows = buildupRows([{ strike:24000, ce:{ ltp:120, previousClose:100, oi:500, previousOi:400 }, pe:{ ltp:80, previousClose:100, oi:300, previousOi:400 } }, { strike:24050, ce:{ ltp:10 }, pe:null }]);
  assert.equal(rows[0].ce.key, "long_buildup");
  assert.equal(rows[0].pe.key, "long_unwinding");
  assert.equal(rows[1].ce, null);
  assert.equal(buildupTotals(rows).total, 2);
});

test("payoff analyzer: spreads have capped profit and loss, naked shorts are unlimited", function(){
  var bc = [{ side:"buy", type:"CE", strike:24000, premium:150, lots:1 }, { side:"sell", type:"CE", strike:24200, premium:60, lots:1 }];
  var s = payoffStats(bc, 24050, 65);
  assert.equal(s.maxProfit, (200 - 90) * 65);
  assert.equal(s.maxLoss, -90 * 65);
  assert.deepEqual(s.breakevens, [24090]);
  var ss = payoffStats([{ side:"sell", type:"CE", strike:24000, premium:150, lots:1 }, { side:"sell", type:"PE", strike:24000, premium:140, lots:1 }], 24000, 65);
  assert.equal(ss.maxLoss, null);
  assert.deepEqual(ss.breakevens, [23710, 24290]);
  assert.equal(payoffStats([{ side:"buy", type:"CE", strike:24000, premium:150, lots:1 }], 24000, 65).maxProfit, null);
  assert.equal(payoffAt(bc, 24500, 65), 110 * 65);
  assert.equal(presetLegs("ironcondor", 24000, 50).length, 4);
  assert.equal(chainPremium([{ strike:24000, ce:{ ltp:150 } }], 24000, "CE"), 150);
  assert.equal(strikeStep([{ strike:100 }, { strike:150 }, { strike:200 }]), 50);
  assert.equal(LOT_SIZE.NIFTY, 65);
});

test("Learn modules: English and Telugu have the same lessons and answers", function(){
  [PRICE, SCALP, GREEKS, RISK].forEach(function(m){
    assert.equal(m.en.lessons.length, m.te.lessons.length, m.id);
    assert.equal(m.en.quiz.length, m.te.quiz.length, m.id);
    m.en.quiz.forEach(function(q, i){
      assert.equal(q.answer, m.te.quiz[i].answer, m.id + " q" + i);
      assert.ok(q.answer >= 0 && q.answer < q.options.length);
    });
    assert.ok(/[\u0c00-\u0c7f]/.test(m.te.lessons[0].body), m.id + " Telugu text");
  });
  var p = markLesson({}, "risk", 0);
  p = markLesson(p, "risk", 1); p = markLesson(p, "risk", 2);
  p = markQuiz(p, "risk", scoreQuiz(RISK.en.quiz, { 0:0, 1:0, 2:0 }));
  assert.equal(modulePercent(p, RISK), 100);
});

test("no Yahoo Finance or delayed wording is left in visible labels", function(){
  ["src/screens/StockRange.jsx", "src/screens/range/RangeParts.jsx", "src/screens/Scanner.jsx", "src/screens/ScalperMode.jsx", "src/components/ProChart.jsx", "src/market/QuoteBadge.jsx", "src/screens/Watchlist.jsx", "src/screens/Markets.jsx"].forEach(function(f){
    var s = fs.readFileSync(new URL("../" + f, import.meta.url), "utf8").split("\n").filter(function(l){ return !/^\s*(\/\/|\*)/.test(l); }).join("\n");
    assert.ok(!/Yahoo Finance|Yahoo's records|may be delayed|, delayed/.test(s), f);
  });
});

test("news strip opens the reader and never hides itself", function(){
  var s = fs.readFileSync(new URL("../src/components/MarketNewsTicker.jsx", import.meta.url), "utf8");
  assert.ok(s.indexOf("MarketNewsReader") >= 0);
  assert.ok(s.indexOf("setHidden(true)") < 0);
});
