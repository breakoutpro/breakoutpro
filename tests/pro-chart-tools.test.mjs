// TradingView-style Pro chart: indicator maths, drawing helpers, datafeed mapping, 1h candles,
// and source rules for the new chart files. Candles here are FIXTURES (made up for the maths).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { smaSeries, bollingerSeries, macdSeries, atrSeries, supertrendSeries, cprSeries, heikinAshi, STUDIES, emaSeries } from "../src/market/chartStudies.js";
import { TOOLS, fibPrices, barStep, timeToLogical, logicalToTime, magnetPrice, measure, hitTest, shiftDrawing, validDrawing, distToSegment } from "../src/market/chartDrawings.js";
import { CHART_TIMEFRAMES, tfToResolution, resolutionToTf } from "../src/market/chartDatafeed.js";
import { PRO_TIMEFRAMES, INTRADAY_TF } from "../src/market/proChartModel.js";

function read(p){ return fs.readFileSync(new URL("../" + p, import.meta.url), "utf8"); }
var DAY = 86400, IST = 19800;
// 25 fifteen-minute candles a day from 09:15 IST, closes following a wave.
function bars(days){
  var out = [];
  for(var d = 0; d < days; d++){
    for(var k = 0; k < 25; k++){
      var t = (20000 + d) * DAY - IST + (555 + k * 15) * 60;
      var cl = 100 + Math.sin(out.length / 4) * 5 + out.length * 0.05;
      out.push({ t:t, o:cl - 0.3, h:cl + 1, l:cl - 1, c:cl, v:1000 + k });
    }
  }
  return out;
}

test("SMA and Bollinger: right length, middle band is the SMA, bands symmetric", function(){
  var cs = bars(2);
  var s = smaSeries(cs, 20);
  assert.equal(s.length, cs.length - 19);
  var manual = 0; for(var i = 0; i < 20; i++) manual += cs[i].c;
  assert.ok(Math.abs(s[0].v - manual / 20) < 1e-9);
  var b = bollingerSeries(cs, 20, 2);
  assert.equal(b.mid.length, s.length);
  b.mid.forEach(function(p, j){ assert.ok(Math.abs(p.v - s[j].v) < 1e-9); assert.ok(Math.abs((b.upper[j].v - p.v) - (p.v - b.lower[j].v)) < 1e-9); });
  assert.deepEqual(smaSeries(cs.slice(0, 5), 20), []);
});

test("MACD: macd = EMA12 - EMA26, hist = macd - signal, nothing before enough candles", function(){
  var cs = bars(3);
  var m = macdSeries(cs, 12, 26, 9);
  var e12 = emaSeries(cs, 12), e26 = emaSeries(cs, 26);
  var last12 = e12[e12.length - 1].v, last26 = e26[e26.length - 1].v;
  assert.ok(Math.abs(m.macd[m.macd.length - 1].v - (last12 - last26)) < 1e-9);
  assert.equal(m.signal.length, m.macd.length - 8);
  var h = m.hist[m.hist.length - 1], sg = m.signal[m.signal.length - 1], mc = m.macd[m.macd.length - 1];
  assert.ok(Math.abs(h.v - (mc.v - sg.v)) < 1e-9);
  assert.deepEqual(macdSeries(cs.slice(0, 20)).macd, []);
});

test("ATR and Supertrend: values positive, line below close when dir is 1 and above when -1", function(){
  var cs = bars(3);
  var a = atrSeries(cs, 10);
  assert.equal(a.length, cs.length - 10);
  assert.ok(a.every(function(p){ return p.v > 0; }));
  var st = supertrendSeries(cs, 10, 3);
  assert.equal(st.length, a.length);
  var byT = {}; cs.forEach(function(k){ byT[k.t] = k; });
  st.forEach(function(p){ assert.ok(p.dir == 1 || p.dir == -1); if(p.dir == 1) assert.ok(p.v <= byT[p.t].c); else assert.ok(p.v >= byT[p.t].c); });
});

test("CPR: day 2 levels come from day 1 high / low / close; first day has none; a gap starts each later day", function(){
  var cs = bars(3);
  var d1 = cs.slice(0, 25);
  var H = Math.max.apply(null, d1.map(function(k){ return k.h; })), L = Math.min.apply(null, d1.map(function(k){ return k.l; })), C = d1[24].c;
  var r = cprSeries(cs);
  var pv = (H + L + C) / 3, bc = (H + L) / 2, tc = 2 * pv - bc;
  assert.equal(r.pivot[0].t, cs[25].t);
  assert.ok(Math.abs(r.pivot[0].v - pv) < 1e-9);
  assert.ok(Math.abs(r.tc[0].v - Math.max(tc, bc)) < 1e-9 && Math.abs(r.bc[0].v - Math.min(tc, bc)) < 1e-9);
  var gaps = r.pivot.filter(function(p){ return p.gap; });
  assert.equal(gaps.length, 1);
  assert.equal(gaps[0].t, cs[50].t);
  assert.deepEqual(cprSeries(cs.slice(0, 25)).pivot, []);
});

test("Heikin Ashi: close is the OHLC average, high and low contain open and close", function(){
  var cs = bars(1), ha = heikinAshi(cs);
  assert.equal(ha.length, cs.length);
  ha.forEach(function(k, i){
    var c = cs[i];
    assert.ok(Math.abs(k.c - (c.o + c.h + c.l + c.c) / 4) < 1e-9);
    assert.ok(k.h >= Math.max(k.o, k.c) && k.l <= Math.min(k.o, k.c));
  });
});

test("study list: keys unique, panes only for RSI and MACD", function(){
  var keys = STUDIES.map(function(s){ return s.key; });
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(STUDIES.filter(function(s){ return s.pane; }).map(function(s){ return s.key; }), ["rsi", "macd"]);
});

test("drawing tools: fib levels, time <-> bar mapping round trip, magnet, measure", function(){
  assert.deepEqual(TOOLS.map(function(t){ return t.key; }), ["cursor", "trend", "ray", "hline", "vline", "rect", "fib", "measure"]);
  var f = fibPrices(100, 200);
  assert.equal(f[0].price, 200); assert.equal(f[f.length - 1].price, 100);
  assert.ok(Math.abs(f[4].price - (200 - 100 * 0.618)) < 1e-9);
  var times = bars(2).map(function(k){ return k.t; });
  assert.equal(barStep(times), 900);
  [0, 3, 24, 25, 49].forEach(function(i){ assert.equal(timeToLogical(times, times[i]), i); assert.equal(logicalToTime(times, i), times[i]); });
  assert.equal(timeToLogical(times, times[49] + 1800), 51);
  assert.equal(logicalToTime(times, 52), times[49] + 2700);
  assert.equal(magnetPrice({ o:10, h:12, l:9, c:11 }, 11.8), 12);
  var m = measure(100, 105, 3, 13);
  assert.equal(m.change, 5); assert.equal(m.pct, 5); assert.equal(m.bars, 10);
});

test("drawing hit test and move", function(){
  var d1 = { id:"a", type:"trend", pts:[{ t:1, p:1 }, { t:2, p:2 }] };
  var d2 = { id:"b", type:"hline", pts:[{ t:1, p:5 }] };
  var proj = function(d){ return d.id == "a" ? [{ x:10, y:10 }, { x:110, y:110 }] : [{ x:50, y:300 }]; };
  assert.deepEqual(hitTest([d1, d2], proj, 60, 61, 400, 400), { id:"a", handle:-1 });
  assert.deepEqual(hitTest([d1, d2], proj, 112, 108, 400, 400), { id:"a", handle:1 });
  assert.deepEqual(hitTest([d1, d2], proj, 390, 303, 400, 400), { id:"b", handle:-1 });
  assert.equal(hitTest([d1, d2], proj, 300, 100, 400, 400), null);
  assert.ok(distToSegment(0, 5, 0, 0, 10, 0) == 5);
  var times = bars(1).map(function(k){ return k.t; });
  var d = { id:"c", type:"rect", pts:[{ t:times[2], p:100 }, { t:times[5], p:110 }] };
  var mv = shiftDrawing(d, times, 900, 3, -2);
  assert.equal(mv.pts[0].t, times[5]); assert.equal(mv.pts[1].t, times[8]); assert.equal(mv.pts[0].p, 98);
  assert.ok(validDrawing(d)); assert.ok(!validDrawing({ id:"x", type:"trend", pts:[{ t:1, p:1 }] })); assert.ok(!validDrawing({ id:"x", type:"evil", pts:[] }));
});

test("timeframes: 1h added end to end, TradingView resolutions map both ways", function(){
  assert.deepEqual(CHART_TIMEFRAMES, PRO_TIMEFRAMES);
  assert.ok(INTRADAY_TF["1h"]);
  CHART_TIMEFRAMES.forEach(function(tf){ assert.equal(resolutionToTf(tfToResolution(tf)), tf); });
  assert.equal(tfToResolution("1h"), "60"); assert.equal(resolutionToTf("D"), "1D");
  var pc = read("api/_lib/proCandles.js");
  assert.match(pc, /"1h":\s+\{ base:"60", n:1, days:89,\s+y:\["60m", "3mo", 1\] \}/);
});

test("one chart: the Chart tab uses the shared Scalper chart (ProChart) and the old Yahoo SVG chart is gone", function(){
  var ch = read("src/screens/Chart.jsx");
  assert.ok(ch.indexOf("<ScalperChart") >= 0);
  assert.ok(read("src/components/ScalperChart.jsx").indexOf("<ProChart") >= 0);
  assert.ok(ch.indexOf("/api/history") < 0 && ch.indexOf("<svg width={W}") < 0);
  var pc = read("src/components/ProChart.jsx");
  ["DrawToolbar", "StudiesMenu", "attachPrimitive", "CHART_TIMEFRAMES", "loadCandles"].forEach(function(k){ assert.ok(pc.indexOf(k) >= 0, k); });
  assert.ok(pc.indexOf("Charts by TradingView") >= 0, "TradingView credit kept");
});

var FILES = ["src/components/ProChart.jsx", "src/screens/Chart.jsx", "src/components/chart/ChartToolbar.jsx", "src/components/chart/DrawToolbar.jsx",
  "src/components/chart/drawingsPrimitive.js", "src/components/chart/useDrawings.js", "src/components/chart/studySeries.js",
  "src/market/chartStudies.js", "src/market/chartDrawings.js", "src/market/chartDatafeed.js"];
test("source rules and data-only wording in the chart files", function(){
  FILES.forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("`") < 0, f + " backtick");
    assert.ok(s.indexOf("===") < 0 && s.indexOf("!==") < 0, f + " strict equality");
    assert.ok(s.indexOf("Math.random") < 0, f + " random");
    var ui = s.split("\n").filter(function(l){ return !/^\s*(\/\/|\*)/.test(l); }).join("\n");
    assert.ok(!/\b(Bullish|Bearish|Buy now|Sell now|Stop ?loss|Recommend)/i.test(ui) && !/\bTarget\b/.test(ui), f + " advice wording");
  });
});
