import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Dec 21 (his ask): Swing Trading (Large & Mid-Cap) = gainers only that pass
// every swing filter, sorted by CHG% highest first, top 10; free plan sees
// ranks 1-2 with 3-10 locked behind the Pro banner.

function read(p){ return readFileSync(new URL("../" + p, import.meta.url), "utf8"); }

function row(sym, chg, extra){
  return Object.assign({ sym:sym, ltp:110, chgPct:chg, ema20:105, ema50:100, rsi14:60, atrMove:1.2, volRatio:1.0, cap:"large", date:"2026-12-19" }, extra || {});
}

test("only gainers that pass every filter are listed", async function(){
  var m = await import("../src/screens/home/swingModel.js");
  var large = [
    row("UP", 1.5),
    row("FLAT", 0),
    row("DOWN", -0.8),
    row("NOTREND", 2, { ltp:99 }),
    row("EMAFLIP", 2, { ema20:99, ema50:100, ltp:110 }),
    row("RSIHIGH", 3, { rsi14:72 }),
    row("RSILOW", 3, { rsi14:48 }),
    row("NOMOVE", 3, { atrMove:0.5, volRatio:1.2 }),
    row("VOLONLY", 0.9, { atrMove:0.4, volRatio:1.8 }),
    row("DOWNATR", 0.2, { atrMove:-1.5, volRatio:1.0 }),
    row("NODATA", 2, { rsi14:null })
  ];
  var top = m.swingTop(large, []);
  assert.deepEqual(top.map(function(r){ return r.sym; }), ["UP", "VOLONLY"]);
  top.forEach(function(r){ assert.ok(r.chgPct > 0); });
});

test("sorted by CHG% highest first and capped at 10, large and mid together", async function(){
  var m = await import("../src/screens/home/swingModel.js");
  var large = [], mid = [];
  for(var i = 1; i <= 8; i++) large.push(row("L" + i, i * 0.3));
  for(var j = 1; j <= 8; j++) mid.push(row("M" + j, j * 0.31, { cap:"mid" }));
  var top = m.swingTop(large, mid);
  assert.equal(top.length, 10);
  for(var k = 1; k < top.length; k++) assert.ok(top[k-1].chgPct >= top[k].chgPct);
  assert.equal(top[0].sym, "M8");
  assert.equal(top[0].rank, 1);
  assert.equal(top[9].rank, 10);
  assert.equal(m.swingTop(large, mid, 3).length, 3);
});

test("free plan sees 2, Pro sees all; fewer than 10 shows only those", async function(){
  var m = await import("../src/screens/home/swingModel.js");
  var rows = [];
  for(var i = 1; i <= 7; i++) rows.push(row("S" + i, i));
  var top = m.swingTop(rows, []);
  var free = m.swingView(top, false);
  assert.equal(free.open.length, 2);
  assert.equal(free.locked, 5);
  assert.equal(free.total, 7);
  var pro = m.swingView(top, true);
  assert.equal(pro.open.length, 7);
  assert.equal(pro.locked, 0);
  var two = m.swingView(top.slice(0, 2), false);
  assert.equal(two.locked, 0);
  assert.equal(m.swingView([], false).open.length, 0);
});

test("last-session rows still filter and show their session date", async function(){
  var m = await import("../src/screens/home/swingModel.js");
  assert.equal(m.swingSession([row("A", 1, { date:"2026-12-18" })], [row("B", 1, { date:"2026-12-19" })]), "19 Dec 2026");
  assert.equal(m.swingSession([], []), null);
  assert.equal(m.swingTop([row("A", 1, { date:"2026-12-19" })], []).length, 1);
});

test("Pro banner, gate and empty note are wired in Home card and full screen", function(){
  var card = read("src/screens/home/HomeSwingCard.jsx");
  var screen = read("src/screens/SwingScreen.jsx");
  var hub = read("src/screens/home/HomeHub.jsx");
  [card, screen].forEach(function(s){
    assert.ok(s.indexOf("Pro Feature") >= 0 && s.indexOf("Subscribe to Unlock Top 10 Swing Setups") > 0, "banner text");
    assert.ok(s.indexOf("go(\"sub\")") > 0, "banner opens plans");
    assert.ok(s.indexOf("swingView(") > 0 && s.indexOf("EMPTY_TEXT") > 0);
  });
  assert.ok(hub.indexOf("isPrem={!!(props.isPrem || props.isAdmin)}") > 0, "Home card gets the subscription flag");
  assert.ok(read("src/App.jsx").indexOf("<SwingScreen isPrem={isPrem || isAdmin}") > 0, "full screen uses the same Pro check");
  assert.ok(screen.indexOf("Matches (2 of 3)") < 0 && screen.indexOf("All stocks") < 0, "no list that shows red stocks");
  [card, screen, read("src/screens/home/swingModel.js")].forEach(function(s){
    assert.ok(!/[^\x00-\x7F]/.test(s), "ascii");
    assert.ok(s.indexOf("\u0060") < 0, "backtick");
    assert.ok(!/[!=]==/.test(s), "triple equals");
    // Dec 22: "Bullish Swing Picks" is his own launch title; nothing else.
    assert.ok(!/Bullish|Bearish|\bbuy\b|\bsell\b|target|stop ?loss|signal/i.test(s.replace(/Bullish Swing Picks/g, "")), "data-only wording");
  });
});
