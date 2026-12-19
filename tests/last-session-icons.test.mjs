import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { indexFromCandles } from "../api/_lib/indexFallback.js";
import { fillMissingIndices, saveLast, loadLast, MAX_AGE_MS } from "../src/state/lastSession.js";
import { pulseStrip } from "../src/screens/home/homePulseModel.js";
import { buildTickerItems } from "../src/state/marketTickerModel.js";

// Dec 19: app icon with BREAKOUT PRO, and last closed session data when the
// market is closed instead of "--" / "Data unavailable".

var FRI = Date.UTC(2026, 11, 18, 3, 45); // Fri 18 Dec 2026 09:15 IST candle
var THU = Date.UTC(2026, 11, 17, 3, 45);
var SAT_EVENING = Date.UTC(2026, 11, 19, 13, 30);

test("indexFromCandles gives the last session close and % change", function(){
  var e = indexFromCandles([{ t:THU, c:25660.25, h:25679.65, l:25455.9 }, { t:FRI, c:25728.55, h:25819.6, l:25543.3 }], SAT_EVENING);
  assert.equal(e.ltp, 25728.55);
  assert.equal(e.prevClose, 25660.25);
  assert.ok(Math.abs(e.chgPct - 0.2662) < 0.001);
  assert.equal(e.sessionDate, "2026-12-18");
  assert.equal(e.lastSession, true);
  assert.equal(e.freshness.status, "DELAYED");
  assert.equal(e.freshness.sourceTimestamp, FRI + (6 * 60 + 15) * 60000); // 15:30 IST close
});

test("indexFromCandles never invents: too few candles -> null", function(){
  assert.equal(indexFromCandles(null, SAT_EVENING), null);
  assert.equal(indexFromCandles([{ t:FRI, c:100 }], SAT_EVENING), null);
  assert.equal(indexFromCandles([{ t:THU, c:null }, { t:FRI, c:100 }], SAT_EVENING), null);
});

test("indexFromCandles: a candle of a running session is never dated as live", function(){
  var now = FRI + 60 * 60000; // 10:15 IST same day
  var e = indexFromCandles([{ t:THU, c:100 }, { t:FRI, c:101 }], now);
  assert.ok(now - e.freshness.sourceTimestamp > 15 * 60000);
});

test("fillMissingIndices keeps the last real quote of a missing index only", function(){
  var prev = { indices:{ NIFTY:{ ltp:25728.55, chgPct:0.24, freshness:{ status:"LIVE", sourceTimestamp:FRI } }, VIX:{ ltp:13.39, chgPct:-8.1, freshness:{ sourceTimestamp:FRI } } } };
  var next = { session:"WEEKEND", indices:{ NIFTY:{ ltp:25730, chgPct:0.25, freshness:{ sourceTimestamp:FRI } }, VIX:{ ltp:null, freshness:{ status:"UNAVAILABLE" } } } };
  var out = fillMissingIndices(next, prev);
  assert.equal(out.indices.NIFTY.ltp, 25730);
  assert.equal(out.indices.VIX.ltp, 13.39);
  assert.equal(out.indices.VIX.lastSession, true);
  assert.equal(out.indices.VIX.freshness.status, "DELAYED");
  assert.equal(next.indices.VIX.ltp, null); // input untouched
  assert.equal(fillMissingIndices(next, null), next);
  // the ticker labels the filled value CLOSED on a weekend, never LIVE
  var items = buildTickerItems(out, { now:SAT_EVENING });
  var vix = items.filter(function(i){ return i.key == "VIX"; })[0];
  assert.equal(vix.value, 13.39);
  assert.equal(vix.state, "closed");
});

test("saveLast / loadLast round trip and expiry", function(){
  var mem = {};
  globalThis.localStorage = { getItem:function(k){ return k in mem ? mem[k] : null; }, setItem:function(k, v){ mem[k] = String(v); } };
  try{
    saveLast("fiidii", { date:"18-Dec-2026" }, 1000);
    assert.deepEqual(loadLast("fiidii", 2000).data, { date:"18-Dec-2026" });
    assert.equal(loadLast("fiidii", 1000 + MAX_AGE_MS + 1), null);
    assert.equal(loadLast("nothing", 2000), null);
  } finally { delete globalThis.localStorage; }
});

test("AI Market Pulse marks a last-session PCR", function(){
  var cells = pulseStrip(null, [], null, { pcr:0.93 }, { pcrLastSession:true });
  var pcr = cells.filter(function(c){ return c.id == "pcr"; })[0];
  assert.equal(pcr.value, "0.93");
  assert.equal(pcr.sub, "Last session | Data Only");
  assert.equal(pulseStrip(null, [], null, { pcr:0.93 }).filter(function(c){ return c.id == "pcr"; })[0].sub, "Data Only");
});

test("manifest, favicon and Apple icon point at the new blue B icons", function(){
  var m = JSON.parse(fs.readFileSync("public/manifest.json", "utf8"));
  var srcs = m.icons.map(function(i){ return i.src.split("?")[0]; });
  ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-192-maskable.png", "/icons/icon-512-maskable.png", "/icons/app-icon.svg"].forEach(function(s){
    assert.ok(srcs.indexOf(s) >= 0, s);
    assert.ok(fs.existsSync("public" + s), s);
  });
  assert.ok(m.icons.some(function(i){ return i.purpose == "maskable" && i.sizes == "512x512"; }));
  function pngSize(f){ var b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }
  assert.deepEqual(pngSize("public/icons/icon-192.png"), [192, 192]);
  assert.deepEqual(pngSize("public/icons/icon-512.png"), [512, 512]);
  assert.deepEqual(pngSize("public/icons/apple-touch-icon.png"), [180, 180]);
  assert.deepEqual(pngSize("public/apple-touch-icon.png"), [180, 180]);
  var html = fs.readFileSync("index.html", "utf8");
  assert.ok(html.indexOf("/favicon.ico?v=5") >= 0);
  assert.ok(html.indexOf("/icons/apple-touch-icon.png?v=5") >= 0);
  assert.ok(html.indexOf("/icons/favicon.svg?v=5") >= 0);
  assert.ok(fs.readFileSync("public/icons/app-icon.svg", "utf8").indexOf("#2563EB") >= 0);
  assert.ok(fs.readFileSync("public/sw.js", "utf8").indexOf("bp-shell-v5") >= 0);
});
