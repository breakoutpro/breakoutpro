// Clean 3-column Home (Dec 2026): pure helpers only (no React needed).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { signedNum, sectorPills, setupRows, gainLoseRows } from "../src/screens/home/homeCleanModel.js";
import { buildTickerItems } from "../src/state/marketTickerModel.js";

test("signedNum: sign, Indian format, zero has no sign, missing -> null", function(){
  assert.equal(signedNum(-41.5, 2), "-41.50");
  assert.equal(signedNum(1234.5, 2), "+1,234.50");
  assert.equal(signedNum(0.001, 2), "0.00");
  assert.equal(signedNum(null, 2), null);
  assert.equal(signedNum(NaN, 2), null);
});

test("sector strip: 7 short pills in order, missing stays null", function(){
  var p = sectorPills([{ sym:"IT", chgPct:-1.1 }, { sym:"BANK", chgPct:0.4 }]);
  assert.deepEqual(p.map(function(x){ return x.label; }), ["BANK", "IT", "AUTO", "PHARMA", "ENERGY", "METAL", "FMCG"]);
  assert.equal(p[0].chgPct, 0.4);
  assert.equal(p[1].chgPct, -1.1);
  assert.equal(p[2].chgPct, null);
});

test("setups: tagged rows only, biggest volume first, one tag each", function(){
  var r = setupRows([
    { sym:"A", ltp:10, chgPct:1, volRatio:1.2, tags:["breakout"] },
    { sym:"B", ltp:20, chgPct:-2, volRatio:3.1, tags:["breakdown", "volspike"] },
    { sym:"C", ltp:30, chgPct:0.5, volRatio:2, tags:["volspike"] },
    { sym:"D", ltp:40, chgPct:0.1, volRatio:9, tags:[] }
  ], 8);
  assert.deepEqual(r.map(function(x){ return x.sym; }), ["B", "C", "A"]);
  assert.deepEqual(r.map(function(x){ return x.tag; }), ["breakdown", "volspike", "breakout"]);
  assert.equal(setupRows(null).length, 0);
});

test("gainers / losers: points = LTP - previous close, sorted, capped", function(){
  var m = [
    { sym:"A", ltp:110, prevClose:100, chgPct:10 },
    { sym:"B", ltp:95, prevClose:100, chgPct:-5 },
    { sym:"C", ltp:102, prevClose:100, chgPct:2 },
    { sym:"D", ltp:50, chgPct:-1 },
    { sym:"E", ltp:50, prevClose:50, chgPct:0 }
  ];
  var g = gainLoseRows(m, "gain", 8);
  assert.deepEqual(g.map(function(x){ return x.sym; }), ["A", "C"]);
  assert.equal(g[0].pts, 10);
  var l = gainLoseRows(m, "lose", 1);
  assert.deepEqual(l.map(function(x){ return x.sym; }), ["B"]);
  assert.equal(gainLoseRows(m, "lose", 8)[1].pts, null, "no previous close -> no points, not a guess");
});

test("slim ticker: crude gets points from the feed, GIFT stays unavailable", function(){
  var now = Date.parse("2026-12-11T10:00:00Z");
  var items = buildTickerItems({ session:"CLOSED", indices:{ NIFTY:{ ltp:25921.8, prevClose:25963.3, chgPct:-0.16, freshness:{ sourceTimestamp:now } } },
    global:{ items:[{ name:"Crude Oil (WTI)", ltp:60.1, chg:-0.42, chgPct:-0.69, freshness:"DELAYED", ts:now }] } }, { now:now });
  var by = {};
  items.forEach(function(it){ by[it.key] = it; });
  assert.ok(Math.abs(by.NIFTY.chgAbs + 41.5) < 1e-6);
  assert.equal(by.CRUDE.chgAbs, -0.42);
  assert.equal(by.GIFT.value, null);
});

test("slim strip has no date / state subtitle and stays under 44px", function(){
  var s = fs.readFileSync("src/components/IndexStrip.jsx", "utf8");
  var slim = s.slice(s.indexOf("function SlimStrip"));
  assert.ok(slim.indexOf("height:40,maxHeight:44") >= 0);
  assert.ok(slim.indexOf("stateLabel") < 0 && slim.indexOf("asOf") < 0, "slim strip shows no CLOSED / time text");
});
