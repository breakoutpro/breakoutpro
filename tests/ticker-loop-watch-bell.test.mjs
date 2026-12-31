// Dec 31 (his ask): top ticker = top 5 large cap gainers, top 5 losers, NIFTY / SENSEX / BANK NIFTY in a
// slow loop; My Watchlist line on Home; header bell with a number for watchlist alerts.
// Rules: no backtick, no triple-equals, ASCII only.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { moverPicks, loopItems, moversFeed, loopSpeed, nextOffset, copiesFor, SEC_PER_ITEM, DELAY_MS } from "../src/screens/home/tickerLoopModel.js";
import { checkWatch, unseenCount, markAllSeen, badgeText, emptyBell, istDay } from "../src/alerts/watchBell.js";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

var M = [
  { sym:"HINDALCO", ltp:917.05, prevClose:875.05, chgPct:4.8 }, { sym:"TCS", ltp:2507.4, prevClose:2432.4, chgPct:3.08 },
  { sym:"A", ltp:10, prevClose:9.9, chgPct:1.01 }, { sym:"B", ltp:10, prevClose:9.95, chgPct:0.5 }, { sym:"C", ltp:10, prevClose:9.97, chgPct:0.3 },
  { sym:"D", ltp:10, prevClose:9.99, chgPct:0.1 }, { sym:"FLAT", ltp:10, prevClose:10, chgPct:0 },
  { sym:"ULTRACEMCO", ltp:11466, prevClose:11995, chgPct:-4.41 }, { sym:"SUNPHARMA", ltp:2130.6, prevClose:2206.2, chgPct:-3.43 },
  { sym:"E", ltp:10, prevClose:10.1, chgPct:-0.99 }, { sym:"F", ltp:10, prevClose:10.05, chgPct:-0.5 }, { sym:"G", ltp:10, prevClose:10.02, chgPct:-0.2 },
  { sym:"H", ltp:10, prevClose:10.01, chgPct:-0.1 }, { sym:"NOPCT", ltp:10, chgPct:null }
];

test("ticker order: 5 gainers (biggest first), 5 losers (biggest fall first), then NIFTY, SENSEX, BANK NIFTY", function(){
  var p = moverPicks(M);
  assert.deepEqual(p.gainers.map(function(x){ return x.sym; }), ["HINDALCO", "TCS", "A", "B", "C"]);
  assert.deepEqual(p.losers.map(function(x){ return x.sym; }), ["ULTRACEMCO", "SUNPHARMA", "E", "F", "G"]);
  assert.equal(p.gainers[0].kind, "gain"); assert.equal(p.losers[0].kind, "lose");
  assert.equal(p.gainers[0].chgAbs, 42);
  var idx = [{ key:"BANKNIFTY", label:"BANK NIFTY", value:1 }, { key:"NIFTY", label:"NIFTY", value:1 }, { key:"SENSEX", label:"SENSEX", value:1 }, { key:"VIX", value:1 }];
  var all = loopItems(p, idx);
  assert.equal(all.length, 13);
  assert.deepEqual(all.slice(10).map(function(x){ return x.key; }), ["NIFTY", "SENSEX", "BANKNIFTY"], "VIX is not in his order");
});

test("speed: each name moves its own width in 3 s; pause keeps the spot; wraps at one copy", function(){
  assert.equal(SEC_PER_ITEM, 3);
  assert.equal(loopSpeed(3000, 13), 3000 / 39);
  assert.equal(nextOffset(100, 200, 50, 3000, false), 110);
  assert.equal(nextOffset(100, 200, 50, 3000, true), 100, "paused: same spot");
  assert.equal(nextOffset(2995, 200, 50, 3000, false), 5, "seamless wrap");
  assert.equal(nextOffset(10, 5000, 50, 3000, false), 22.5, "a long frame gap (tab hidden) never jumps far");
  assert.equal(copiesFor(1366, 3000), 2); assert.equal(copiesFor(1366, 500), 4);
});

test("pill: Live with the newest stock time, Delayed when stale, Closed out of hours", function(){
  var now = 1798694957000;
  var q = { TCS:{ price:1, asOf:now - 3000, status:"DELAYED" }, A:{ price:1, asOf:now - 9000, status:"LIVE" } };
  assert.deepEqual(moversFeed(["TCS", "A"], q, true, now), { tone:"live", at:now - 3000 });
  var old = { TCS:{ price:1, asOf:now - DELAY_MS - 1000, status:"STALE" } };
  assert.equal(moversFeed(["TCS"], old, true, now).tone, "delayed");
  assert.equal(moversFeed([], {}, true, now).tone, "delayed");
  assert.equal(moversFeed(["TCS"], q, false, now).tone, "closed");
});

test("bell: 3% move and yesterday's high / low, once per stock per kind per day", function(){
  var now = Date.UTC(2026, 11, 31, 5, 30);
  var rows = [
    { sym:"TCS", price:2507.4, chgPct:3.08, prevHigh:2440, prevLow:2400, asOf:now - 3000 },
    { sym:"SUNPHARMA", price:2130.6, chgPct:-3.43, prevHigh:2220, prevLow:2150, asOf:now - 3000 },
    { sym:"RELIANCE", price:1223.2, chgPct:0.2, prevHigh:1230, prevLow:1210, asOf:now - 3000 },
    { sym:"OLD", price:100, chgPct:9, asOf:now - 3 * 86400000 }
  ];
  var r = checkWatch(emptyBell(now), rows, now);
  assert.deepEqual(r.added.map(function(x){ return x.sym + ":" + x.kind; }).sort(), ["SUNPHARMA:belowLow", "SUNPHARMA:down3", "TCS:aboveHigh", "TCS:up3"]);
  assert.ok(r.added.some(function(x){ return x.text == "TCS is up 3.08% today (2,507.40)"; }));
  assert.equal(unseenCount(r.state), 4);
  var again = checkWatch(r.state, rows, now + 60000);
  assert.equal(again.added.length, 0, "no repeat");
  assert.equal(unseenCount(markAllSeen(again.state)), 0);
  var next = checkWatch(again.state, [], now + 86400000);
  assert.equal(next.state.day, istDay(now + 86400000)); assert.equal(next.state.items.length, 0, "a new day starts empty");
  assert.equal(badgeText(3), "3"); assert.equal(badgeText(12), "9+"); assert.equal(badgeText(0), "");
});

test("Home: My Watchlist line on top (phone and laptop); headers use the bell with a number", function(){
  ["src/screens/home/EquityHomeMobile.jsx", "src/screens/home/ProHomeTerminal.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf("<HomeWatchlistLine") > s.indexOf("<HomeIndexStrip") && s.indexOf("<HomeWatchlistLine") < s.indexOf("<HomeHub"), f);
  });
  var line = read("src/screens/home/HomeWatchlistLine.jsx");
  assert.ok(line.indexOf("No stocks yet.") > 0 && line.indexOf("+ Add stock") > 0, "empty watchlist says add a stock");
  assert.ok(read("src/components/AppHeader.jsx").indexOf("<BellButton") > 0 && read("src/components/GlobalHeader.jsx").indexOf("<BellButton") > 0);
  assert.ok(read("src/components/BellButton.jsx").indexOf("data-testid=\"bell-count\"") > 0);
});

test("new files: ASCII, no backticks, no triple-equals, data words only", function(){
  ["src/screens/home/tickerLoopModel.js", "src/screens/home/HomeIndexStrip.jsx", "src/screens/home/HomeWatchlistLine.jsx", "src/alerts/watchBell.js",
   "src/components/BellButton.jsx", "src/hooks/useWatchRows.js"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " ascii");
    assert.ok(s.indexOf(String.fromCharCode(96)) < 0, f + " backtick");
    assert.ok(s.indexOf("===") < 0, f + " triple-equals");
    assert.ok(!/\b(buy|sell|target|stop ?loss|tip)\b/i.test(s.replace(/\/\/.*$/gm, "").replace(/\.target\b/g, "")), f + " data words (DOM e.target aside)");
  });
});
