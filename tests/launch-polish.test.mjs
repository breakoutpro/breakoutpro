// Dec 22 (his ask, launch polish): clear card titles, Bullish Swing Picks never
// empty, the live candle moves volume and price line too, instant cache-first Home.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { swingPicks, swingTags, swingView, FALLBACK_MIN, EMPTY_TEXT } from "../src/screens/home/swingModel.js";
import { applyTick, volumeDelta } from "../src/market/liveTick.js";

function read(p){ return fs.readFileSync(p, "utf8"); }
function row(sym, chg, extra){
  return Object.assign({ sym:sym, ltp:110, chgPct:chg, ema20:105, ema50:100, rsi14:60, atrMove:0.2, volRatio:1.0, cap:"large", date:"2026-12-22" }, extra || {});
}
var weak = { ltp:90, ema20:95, ema50:100, rsi14:40 };

test("Tier 1: CHG% above 0, close > 20 EMA > 50 EMA, RSI 50-70, sorted by CHG%, top 10", function(){
  var large = [];
  for(var i = 1; i <= 12; i++) large.push(row("L" + i, i * 0.2));
  large.push(row("RED", -1), row("HOT", 5, { rsi14:75 }));
  var p = swingPicks(large, []);
  assert.equal(p.length, 10);
  assert.equal(p[0].sym, "L12");
  p.forEach(function(r, i){ assert.equal(r.fallback, false); assert.equal(r.rank, i + 1); assert.ok(r.chgPct > 0); });
});

test("Tier 2: fewer than 3 pass -> top % gainers fill to 10 with a Top Gainer tag; never a red stock", function(){
  var large = [row("PASS", 0.5)];
  for(var i = 1; i <= 15; i++) large.push(row("G" + i, i * 0.1, weak));
  large.push(row("RED1", -2, weak), row("FLAT", 0, weak));
  var mid = [row("MIDUP", 3, Object.assign({ cap:"mid" }, weak))];
  var p = swingPicks(large, mid);
  assert.equal(FALLBACK_MIN, 3);
  assert.equal(p.length, 10);
  assert.equal(p[0].sym, "PASS", "filter passes first");
  assert.equal(p[0].fallback, false);
  assert.equal(p[1].sym, "MIDUP", "then the biggest gainer");
  p.slice(1).forEach(function(r){ assert.equal(r.fallback, true); assert.ok(r.chgPct > 0); assert.equal(swingTags(r)[0].t, "Top Gainer"); });
  for(var k = 2; k < p.length; k++) assert.ok(p[k-1].chgPct >= p[k].chgPct);
  var free = swingView(p, false);
  assert.equal(free.open.length, 2, "free plan still sees 2");
  assert.equal(free.locked, 8);
  assert.equal(swingView(p, true).open.length, 10, "Pro sees 10");
});

test("3 or more passes -> no fallback rows; nothing up at all -> empty", function(){
  var p = swingPicks([row("A", 1), row("B", 2), row("C", 3), row("G", 4, weak)], []);
  assert.deepEqual(p.map(function(r){ return r.sym; }), ["C", "B", "A"]);
  assert.equal(swingPicks([row("R", -1, weak)], []).length, 0);
  assert.ok(EMPTY_TEXT.indexOf("passes all") < 0);
});

test("Home cards: launch titles, LIVE and TOP 10 badges, no code tags, no grey footnotes", function(){
  var radar = read("src/screens/home/HomeBreakoutRadar.jsx");
  var swing = read("src/screens/home/HomeSwingCard.jsx");
  var hub = read("src/screens/home/HomeHub.jsx");
  assert.ok(hub.indexOf('title="Live Breakout Signals"') > 0);
  assert.ok(radar.indexOf("badge={<LiveBadge/>}") > 0 && radar.indexOf('code="RDR"') < 0 && radar.indexOf("radarNote") < 0);
  assert.ok(swing.indexOf('title="Bullish Swing Picks"') > 0 && swing.indexOf('<CountBadge text="TOP 10"/>') > 0);
  assert.ok(swing.indexOf('code="SWG"') < 0 && swing.indexOf("Gainers only, top 10") < 0 && swing.indexOf("swingPicks(") > 0);
  assert.ok(radar.indexOf("export default memo(") > 0 && swing.indexOf("export default memo(") > 0);
  var ui = read("src/screens/home/HomeUi.jsx");
  assert.ok(ui.indexOf("export function LiveBadge") > 0 && ui.indexOf("bp-pulse") > 0 && ui.indexOf("CLOSED") > 0);
  assert.ok(hub.indexOf("NIFTY 50 stocks") < 0);
});

test("live tick adds the traded volume to the moving candle and the next one", function(){
  var T0 = Date.UTC(2026, 11, 22, 6, 30, 0) / 1000;
  var bars = [{ t:T0, o:100, h:101, l:99, c:100.5, v:500 }];
  var r = applyTick(bars, "5m", 101.5, (T0 + 30) * 1000, 120);
  assert.deepEqual([r.data[0].h, r.data[0].c, r.data[0].v], [101.5, 101.5, 620]);
  var n = applyTick(bars, "5m", 100.2, (T0 + 310) * 1000, 40);
  assert.equal(n.kind, "new");
  assert.equal(n.data[1].v, 40);
  assert.equal(applyTick(bars, "5m", 101, (T0 + 30) * 1000).data[0].v, 500, "no volume info -> unchanged");
  assert.equal(volumeDelta(null, 1000), 0);
  assert.equal(volumeDelta(1000, 1250), 250);
  assert.equal(volumeDelta(1250, 900), 0, "a drop never makes negative volume");
});

test("chart: tick updates the volume bar and the live price line; API sends day volume", function(){
  var chart = read("src/components/ProChart.jsx");
  assert.ok(chart.indexOf("r2.vol.update(volBar(bar))") > 0);
  assert.ok(chart.indexOf("priceLineVisible:true") > 0 && chart.indexOf("volumeDelta(dayVol, q.volume)") > 0);
  assert.ok(chart.indexOf("export default memo(ProChart, sameChartProps)") > 0);
  assert.ok(read("api/market.js").indexOf("volume:tq.volume != null ? tq.volume : null") > 0);
  assert.ok(read("src/market/chartDatafeed.js").indexOf("volume:typeof d.volume") > 0);
});

test("Home opens from this device's cache: market mood seeds on first paint, feeds stay quiet when unchanged", function(){
  var mood = read("src/hooks/useMarketMood.js");
  assert.ok(mood.indexOf("function seedFromDevice()") > 0 && mood.indexOf('useState(seed ? "ok" : "loading")') > 0);
  var feeds = read("src/state/liveFeeds.js");
  assert.ok(feeds.indexOf("sameData(st.data, d)") > 0 && feeds.indexOf("useMemo(function()") > 0);
  assert.ok(read("src/screens/Scanner.jsx").indexOf("useMemo(function(){ return matrixRows(scan); }, [scan])") > 0);
  ["src/state/liveFeeds.js", "src/screens/home/HomeUi.jsx", "src/screens/home/HomeHub.jsx", "src/screens/home/swingModel.js",
   "src/screens/home/HomeSwingCard.jsx", "src/screens/home/HomeBreakoutRadar.jsx", "src/components/ProChart.jsx", "src/market/liveTick.js", "src/screens/SwingScreen.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " ascii");
    assert.ok(s.indexOf("\u0060") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
  });
});
