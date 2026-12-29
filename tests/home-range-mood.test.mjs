import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { niftyRange, pickLevels, homeMood, moodReasons, moodTone, moodWordKey, rangeMoodText, fmtLevel } from "../src/screens/home/homeRangeMoodModel.js";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

// 60 daily candles that swing between about 25,800 and 26,400 (a box), oldest first.
function boxCandles(){
  var out = [], t0 = Date.UTC(2026, 8, 25);
  for(var i = 0; i < 60; i++){
    var mid = 26100 + 280 * Math.sin(i / 3);
    out.push({ t:t0 + i * 86400000, h:mid + 60, l:mid - 60, c:mid });
  }
  return out;
}
function store(ltp, extra){
  return Object.assign({ indices:{ NIFTY:{ ltp:ltp, chgPct:0.2 } }, directionHistory:{ NIFTY:{ candles:boxCandles() } } }, extra || {});
}

test("range card: price inside the box gives resistance above, support below and a dot between", function(){
  var r = niftyRange(store(26100));
  assert.ok(r, "card model");
  assert.ok(r.res > 26100 && r.sup < 26100, "levels on each side");
  assert.equal(r.resPts, Math.round(r.res - 26100));
  assert.ok(r.pos > 0 && r.pos < 100);
  assert.ok(["in_range", "near_res", "near_sup"].indexOf(r.state) >= 0);
});

test("range card: above the 3-month high says so and has no resistance", function(){
  var r = niftyRange(store(26600));
  assert.equal(r.state, "above_high");
  assert.equal(r.res, null);
  assert.equal(r.pos, 100);
});

test("range card: no price or too few candles -> no card (null), never a dash", function(){
  assert.equal(niftyRange(null), null);
  assert.equal(niftyRange({ indices:{ NIFTY:{ ltp:null } }, directionHistory:{ NIFTY:{ candles:boxCandles() } } }), null);
  assert.equal(niftyRange({ indices:{ NIFTY:{ ltp:26100 } }, directionHistory:{ NIFTY:{ candles:boxCandles().slice(-10) } } }), null);
  assert.equal(niftyRange({ indices:{ NIFTY:{ ltp:26100 } } }), null);
});

test("mood colour and word follow his bands: 0-40 red, 41-60 yellow, 61-100 green", function(){
  assert.equal(moodTone(40), "down"); assert.equal(moodTone(41), "neutral");
  assert.equal(moodTone(60), "neutral"); assert.equal(moodTone(61), "up");
  assert.equal(moodWordKey(55), "neutral"); assert.equal(moodWordKey(15), "strongDown"); assert.equal(moodWordKey(90), "strongUp");
  assert.equal(rangeMoodText("en").neutral, "Neutral");
});

test("mood reasons come from real inputs, in VIX, FII, BANKNIFTY order", function(){
  var d = { indices:{ VIX:{ ltp:13.2, chgPct:-3.1 }, NIFTY:{ chgPct:0.2 }, BANKNIFTY:{ chgPct:-0.6 } } };
  assert.deepEqual(moodReasons(d, { fii:{ net:1450 } }), ["vixEasing", "fiiBuy", "bankWeak"]);
  assert.deepEqual(moodReasons(d, null), ["vixEasing", "bankWeak"]);
  assert.deepEqual(moodReasons(d, { fii:{ net:14.33 } }), ["vixEasing", "fiiFlat", "bankWeak"], "under Rs 100 Cr reads as flat");
  assert.deepEqual(moodReasons(d, { fii:{ net:-820 } })[1], "fiiSell");
  assert.deepEqual(moodReasons({ indices:{}, context3d:{ return3dPct:-1.2 } }, null), ["trendDown"]);
  assert.deepEqual(moodReasons({ indices:{} }, null), []);
});

test("mood card: no score -> no card", function(){
  assert.equal(homeMood(null, {}, null), null);
  assert.equal(homeMood({ score:null }, {}, null), null);
  var m = homeMood({ score:55 }, { indices:{} }, null);
  assert.equal(m.score, 55); assert.equal(m.tone, "neutral");
});

test("range levels go by price, not by list: a support band above the price is the resistance overhead (Dec 24 live case)", function(){
  // Live 9:20 AM: NIFTY 25,435; tested levels 26,072 and 25,424 (rejections), 25,511 and 22,276 (bounces).
  var lv = pickLevels([{ level:26071.57 }, { level:25424.35 }, { level:25510.9 }, { level:22275.95 }], 25435.4, 26150.55, 22179.9);
  assert.equal(lv.res, 25510.9);
  assert.equal(lv.sup, 25424.35);
  var none = pickLevels([], 25435.4, 26150.55, 22179.9);
  assert.equal(none.res, 26150.55); assert.equal(none.resKind, "edge");
  assert.equal(none.sup, 22179.9); assert.equal(none.supKind, "edge");
});

test("levels print as whole points with Indian grouping", function(){
  assert.equal(fmtLevel(26250.4), "26,250");
});

test("Home draws Mood, Range and Breakouts first in the workspace (Dec 28), signed in only; a card opens the same page on phone and laptop", function(){
  ["src/screens/home/EquityHomeMobile.jsx", "src/screens/home/ProHomeTerminal.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf("<HomeIndexStrip") > 0 && s.indexOf("<HomeIndexStrip") < s.indexOf("<HomeHub"), f + ": slim index strip above the workspace");
  });
  var hub = read("src/screens/home/HomeHub.jsx");
  var ws = hub.indexOf("function Workspace(");
  assert.ok(hub.indexOf("{[card.mood, card.range, card.brk, card.candle]}", ws) > ws, "phone order");
  assert.ok(hub.indexOf("<MoodCard key=\"mood\"", ws) > ws && hub.indexOf("<MoodTallCard", ws) > ws, "phone cards and laptop big cards");
  assert.ok(hub.indexOf("mood:function(){ goTab(\"marketmood\"); }") > 0);
  var cards = read("src/screens/home/HomeFeatureCards.jsx");
  assert.ok(cards.indexOf("Data unavailable") < 0 && cards.indexOf("\"--\"") < 0);
});

test("Home rows (his rule): a section with no rows is hidden, heading, View all and Scalper link included", function(){
  var rows = read("src/screens/home/HomeSignalRows.jsx");
  assert.ok(rows.indexOf("if(!showSig && !showSwing) return null") > 0, "both empty -> nothing");
  assert.ok(rows.indexOf("{showSig ? <section data-testid=\"home-breakout-rows\"") > 0, "signals section only with rows");
  assert.ok(rows.indexOf("{showSwing ? <section data-testid=\"home-swing-rows\"") > 0, "swing section only with rows");
  assert.ok(rows.indexOf("Data unavailable") < 0 && rows.indexOf("tx.na") < 0, "no Data unavailable line");
  var scalp = rows.indexOf("home-scalper-link"), sigOpen = rows.indexOf("{showSig ? <section"), sigClose = rows.indexOf("</section> : null}");
  assert.ok(scalp > sigOpen && scalp < sigClose, "Scalper link lives inside the signals section");
});
