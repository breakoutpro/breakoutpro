import test from "node:test";
import assert from "node:assert/strict";
import { homeMovers, pulseLines } from "../src/screens/home/homePulseModel.js";

// Dec 18: Home live view - top 5 movers and the AI Market Pulse lines.

test("homeMovers tops the radar up with the biggest movers", function(){
  var scan = { rows:[
    { sym:"AAA", ltp:100, chgPct:0.5, volRatio:2.1, tags:["breakout", "volspike"] },
    { sym:"BBB", ltp:200, chgPct:-3.1, tags:[] },
    { sym:"CCC", ltp:300, chgPct:1.2, tags:[] },
    { sym:"DDD", ltp:400, chgPct:0.1, tags:[] }
  ], levels:[] };
  var r = homeMovers(scan, 3);
  assert.equal(r.length, 3);
  assert.equal(r[0].sym, "AAA");
  assert.equal(r[1].sym, "BBB"); assert.equal(r[1].reasons[0].k, "loser");
  assert.equal(r[2].sym, "CCC"); assert.equal(r[2].reasons[0].k, "gainer");
  assert.deepEqual(homeMovers({ rows:[] }, 5), []);
});

test("pulseLines: NIFTY vs CPR, FII / DII and PCR in data-only words", function(){
  var levels = [{ sym:"NIFTY", type:"index", prevHigh:25100, prevLow:24900, prevClose:25000 }];
  var fd = { state:"live", data:{ fii:{ net:-1234.5 }, dii:{ net:2345.25 }, date:"18-Dec-2026" } };
  var l = pulseLines({ ltp:25200, chgPct:0.8 }, levels, fd, { pcr:0.934, maxPain:25000 });
  assert.equal(l.length, 3);
  assert.ok(l[0].text.indexOf("NIFTY 25,200.00 (+0.80%) | Above CPR") == 0, l[0].text);
  assert.equal(l[1].text, "FII -1,234.50 cr | DII +2,345.25 cr (18-Dec-2026)");
  assert.equal(l[2].text, "PCR 0.93 | Max Pain 25,000 | Data Only");
  var below = pulseLines({ ltp:24800, chgPct:-0.2 }, levels, null, null);
  assert.ok(below[0].text.indexOf("Below CPR") > 0);
  assert.equal(below[1].text, null); assert.equal(below[2].text, null);
  assert.equal(pulseLines(null, null, null, null)[0].text, null);
  l.forEach(function(x){ assert.ok(!/Bullish|Bearish|buy|sell/i.test(x.text || "")); });
});
