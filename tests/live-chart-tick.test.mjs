// Dec 22 (his ask): the chart runs live - the live price moves the last candle between candle reads.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { applyTick, TF_SECONDS } from "../src/market/liveTick.js";

// Tue 22 Dec 2026 12:00 IST = 06:30 UTC
var T0 = Date.UTC(2026, 11, 22, 6, 30, 0) / 1000;
var bars = [{ t:T0 - 300, o:100, h:101, l:99, c:100.5, v:10 }, { t:T0, o:100.5, h:101, l:100, c:100.8, v:5 }];

test("a tick inside the current candle moves its close, high and low", function(){
  var r = applyTick(bars, "5m", 102, (T0 + 60) * 1000);
  assert.equal(r.kind, "last");
  var b = r.data[r.data.length - 1];
  assert.deepEqual([b.t, b.o, b.h, b.l, b.c, b.v], [T0, 100.5, 102, 100, 102, 5]);
  var r2 = applyTick(bars, "5m", 99.5, (T0 + 60) * 1000);
  assert.equal(r2.data[1].l, 99.5);
  assert.equal(bars[1].c, 100.8, "input not changed");
});

test("a tick after the candle's time starts the next candle", function(){
  var r = applyTick(bars, "5m", 101.2, (T0 + 300 + 20) * 1000);
  assert.equal(r.kind, "new");
  var b = r.data[r.data.length - 1];
  assert.deepEqual([b.t, b.o, b.h, b.l, b.c, b.v], [T0 + 300, 101.2, 101.2, 101.2, 101.2, 0]);
  var r2 = applyTick(bars, "1m", 101, (T0 + 185) * 1000);
  assert.equal(r2.data[r2.data.length - 1].t, T0 + 180);
});

test("old quotes, other days, after-close bars and bad input are ignored", function(){
  assert.equal(applyTick(bars, "5m", 101, (T0 - 10) * 1000), null);
  assert.equal(applyTick(bars, "5m", 101, (T0 + 86400) * 1000), null);
  var close = Date.UTC(2026, 11, 22, 10, 0, 0) / 1000;   // 15:30 IST
  assert.equal(applyTick([{ t:close - 300, o:1, h:1, l:1, c:1, v:0 }], "5m", 2, (close + 30) * 1000), null);
  assert.equal(applyTick(bars, "1D", 101, (T0 + 60) * 1000), null);
  assert.equal(applyTick(bars, "5m", 0, (T0 + 60) * 1000), null);
  assert.equal(applyTick([], "5m", 101, (T0 + 60) * 1000), null);
  assert.equal(TF_SECONDS["75m"], 4500);
});

test("chart polls the live tick every 3 s in market hours and the API answers it with a short cache", function(){
  var chart = fs.readFileSync("src/components/ProChart.jsx", "utf8");
  assert.ok(chart.indexOf("var TICK_MS = 3000;") > 0 && chart.indexOf("loadTick(symbol)") > 0 && chart.indexOf("applyTick(") > 0);
  var api = fs.readFileSync("api/market.js", "utf8");
  assert.ok(api.indexOf('action == "tick"') > 0 && api.indexOf("ttlMs:tsess == \"OPEN\" ? 2000 : 0") > 0);
});
