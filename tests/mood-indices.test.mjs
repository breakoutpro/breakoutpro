// Dec 22: index prices for the top strip - Angel One first, Yahoo as backup,
// and an answer with no index price never replaces the phone's last good copy.
import test from "node:test";
import assert from "node:assert/strict";
import { indexFromAngel, indexFromYahoo, pickIndex, withDeadline, CORE_INDEX_KEYS } from "../api/_lib/moodIndices.js";
import { hasIndexPrices } from "../src/state/lastSession.js";
import { INDEX_TOKENS } from "../api/_lib/providers/angelone.js";

function classify(q, ts){ return { sourceTimestamp:ts, status:q && q.exchangeDataDelayedBy == 0 ? "LIVE" : "DELAYED" }; }
var T = Date.UTC(2026, 11, 22, 4, 13, 0);   // Tue 22 Dec 2026 09:43 IST

test("every core index has an Angel One token", function(){
  CORE_INDEX_KEYS.forEach(function(k){ assert.ok(INDEX_TOKENS[k], k); });
});

test("Angel One quote becomes a live index entry", function(){
  var e = indexFromAngel({ price:25434.95, prevClose:25562.55, changePct:-0.5, open:25570.9, high:25609.55, low:25419.15, volume:0, asOf:T }, classify);
  assert.equal(e.ltp, 25434.95);
  assert.equal(e.prevClose, 25562.55);
  assert.equal(e.chgPct, -0.5);
  assert.equal(e.source, "angelone");
  assert.equal(e.freshness.status, "LIVE");
  assert.equal(e.freshness.sourceTimestamp, T);
});

test("Angel One % change is worked out from the previous close when missing", function(){
  var e = indexFromAngel({ price:101, prevClose:100, asOf:T }, classify);
  assert.ok(Math.abs(e.chgPct - 1) < 1e-9);
});

test("no price means no entry, never a made-up number", function(){
  assert.equal(indexFromAngel(null, classify), null);
  assert.equal(indexFromAngel({ price:0, asOf:T }, classify), null);
  assert.equal(indexFromYahoo({ regularMarketPrice:null }, classify), null);
});

test("Angel One wins when Yahoo fails, Yahoo fills in when Angel One fails", function(){
  var a = indexFromAngel({ price:100, prevClose:99, asOf:T }, classify);
  var y = indexFromYahoo({ regularMarketPrice:99.5, regularMarketTime:(T - 900000) / 1000 }, classify);
  assert.equal(pickIndex(a, null).source, "angelone");
  assert.equal(pickIndex(null, y).source, "yahoo");
  assert.equal(pickIndex(a, y).source, "angelone");   // newer quote
  assert.equal(pickIndex(null, null), null);
});

test("a newer Yahoo quote beats an older Angel One one", function(){
  var a = indexFromAngel({ price:100, prevClose:99, asOf:T - 600000 }, classify);
  var y = indexFromYahoo({ regularMarketPrice:99.5, regularMarketTime:T / 1000 }, classify);
  assert.equal(pickIndex(a, y).source, "yahoo");
});

test("withDeadline gives the fallback when the source is slow or fails", async function(){
  var slow = new Promise(function(r){ setTimeout(function(){ r("late"); }, 200); });
  assert.deepEqual(await withDeadline(slow, 20, {}), {});
  assert.equal(await withDeadline(Promise.resolve("fast"), 50, {}), "fast");
  assert.deepEqual(await withDeadline(Promise.reject(new Error("x")), 50, {}), {});
});

test("hasIndexPrices: only an answer with a real index price is kept", function(){
  assert.equal(hasIndexPrices(null), false);
  assert.equal(hasIndexPrices({ indices:{ NIFTY:{ ltp:null, freshness:{ status:"UNAVAILABLE" } } } }), false);
  assert.equal(hasIndexPrices({ indices:{ NIFTY:{ ltp:null }, SENSEX:{ ltp:82818.58 } } }), true);
});
