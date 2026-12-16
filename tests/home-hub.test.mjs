// Market Intelligence Home (Dec 2026 redesign): pure model + language packs.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { moodBadge, breadthBadge, flowBadge, vixBadge, radarRows, optionsBias, wallPosition } from "../src/screens/home/homeHubModel.js";
import { hubText } from "../src/screens/home/homeHubLang.js";

test("mood badges: real values only, unavailable when missing", function(){
  assert.equal(moodBadge(null).tone, "na");
  assert.equal(moodBadge({ score:null, label:"Unavailable" }).tone, "na");
  assert.deepEqual(moodBadge({ score:72, label:"Bullish" }), { tone:"up", key:"bull", score:72 });
  assert.equal(moodBadge({ score:15, label:"Strong Bearish" }).key, "strongBear");
  assert.equal(moodBadge({ score:50, label:"Neutral / Mixed" }).tone, "flat");
  assert.equal(breadthBadge({ adv:35, dec:14, unch:1, total:50 }).tone, "up");
  assert.equal(breadthBadge({ adv:10, dec:39, unch:1, total:50 }).tone, "down");
  assert.equal(breadthBadge(null).tone, "na");
  assert.equal(flowBadge({ state:"unavailable" }).tone, "na");
  var f = flowBadge({ state:"live", data:{ date:"15-Dec-2026", fii:{ net:-1200 }, dii:{ net:1500 } } });
  assert.equal(f.tone, "up"); assert.equal(f.fii, -1200); assert.equal(f.dii, 1500);
  assert.equal(vixBadge({ ltp:12.4 }).band, "low");
  assert.equal(vixBadge({ ltp:15, chgPct:-2 }).band, "normal");
  assert.equal(vixBadge({ ltp:21 }).band, "high");
  assert.equal(vixBadge(null).tone, "na");
});

test("breakout radar: breakouts first, reasons from real tags, max 5", function(){
  var scan = { rows:[
    { sym:"AAA", ltp:100, chgPct:1.2, volRatio:1.7, tags:["volspike"] },
    { sym:"BBB", ltp:200, chgPct:2.5, volRatio:3.2, tags:["breakout", "volspike"] },
    { sym:"CCC", ltp:300, chgPct:-1.8, volRatio:1.1, tags:["breakdown"] },
    { sym:"DDD", ltp:10, chgPct:0.1, volRatio:0.9, tags:[] }
  ], levels:[] };
  var r = radarRows(scan, 5);
  assert.deepEqual(r.map(function(x){ return x.sym; }), ["BBB", "CCC", "AAA"]);
  assert.deepEqual(r[0].reasons.map(function(x){ return x.k; }), ["res", "vol"]);
  assert.equal(r[0].reasons[1].v, 3.2);
  assert.equal(r[1].dir, "down");
  assert.equal(radarRows({ rows:[] }, 5).length, 0);
  assert.equal(radarRows(null, 5).length, 0);
});

test("options bias and wall bar", function(){
  assert.equal(optionsBias(null), null);
  assert.equal(optionsBias({ pcr:1.35 }), "bull");
  assert.equal(optionsBias({ pcr:0.6 }), "bear");
  assert.equal(optionsBias({ pcr:1.0, spot:24000, putWall:{ strike:23800 }, callWall:{ strike:24200 } }), "range");
  assert.equal(optionsBias({ pcr:1.0, spot:24300, putWall:{ strike:23800 }, callWall:{ strike:24200 } }), "bull");
  var w = wallPosition({ spot:24000, maxPain:23900, putWall:{ strike:23800 }, callWall:{ strike:24200 } });
  assert.equal(w.spot, 50); assert.equal(w.maxPain, 25);
  assert.equal(wallPosition({ putWall:{ strike:24200 }, callWall:{ strike:23800 } }), null);
});

test("hub text: English, Telugu and Hindi have every key; other languages fall back", function(){
  var en = hubText("en"), te = hubText("te"), hi = hubText("hi"), kn = hubText("kn");
  Object.keys(en).forEach(function(k){
    assert.ok(te[k] && hi[k], k);
  });
  assert.notEqual(te.radarTitle, en.radarTitle);
  assert.notEqual(hi.pulseTitle, en.pulseTitle);
  assert.equal(kn.radarTitle, en.radarTitle);
  var src = fs.readFileSync("src/screens/home/homeHubLang.js", "utf8");
  assert.ok(!/[^\x00-\x7F]/.test(src));
});
