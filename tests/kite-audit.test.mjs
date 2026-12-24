// Dec 23 audit (his ask): header fits at 100% zoom, no "undefined" time, one price on Range
// Intelligence, instant Portfolio, 5-tool More menu, calculators, desktop 2-column layouts.
// Run: node --test tests/kite-audit.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { withPrice, analyzeRange } from "../src/utils/rangeIntel.js";
import { brokerageCalc, positionSize, marginCalc } from "../src/utils/tradeCalc.js";
import { holdingRows, portfolioTotals } from "../src/utils/portfolioMath.js";
import { sectorMentions } from "../src/screens/news/newsImpact.js";

function read(p){ return fs.readFileSync(new URL("../" + p, import.meta.url), "utf8"); }

test("header: three groups, the icons never shrink, the search keeps a readable floor", function(){
  var h = read("src/components/GlobalHeader.jsx");
  assert.ok(h.indexOf("export function headerLayout") > 0);
  assert.ok(/RIGHT: theme, voice, alerts, profile[\s\S]*flexShrink:0/.test(h), "right group does not shrink");
  assert.ok(h.indexOf("minWidth:L.searchMin") > 0, "search keeps a minimum width");
  assert.ok(h.indexOf("\"Search any NSE stock...\"") > 0);
  assert.ok(read("src/App.jsx").indexOf("function GlobalHeader(") < 0, "one header, in its own file");
});

test("GIFT NIFTY badge never prints undefined minutes", function(){
  var q = read("src/market/QuoteBadge.jsx");
  assert.ok(q.indexOf("var mins = Math.max(1, Math.round(q.delayedBySec / 60)); return") < 0, "the old one-line if is gone");
  assert.ok(/if\(q\.delayKnown && q\.delayedBySec > 0\)\{\s*var mins/.test(q), "minutes only inside the if");
});

function candles(n, start, step){
  var out = [], t = Date.UTC(2026, 8, 1);
  for(var i = 0; i < n; i++){
    var c = start + Math.sin(i / 4) * 10 + i * step;
    out.push({ t:t + i * 86400000, o:c - 1, h:c + 3, l:c - 3, c:c, v:1000 });
  }
  return out;
}

test("Range Intelligence: the bar and levels use the header price", function(){
  var m = analyzeRange(candles(80, 300, 0), null);
  assert.ok(m.ok);
  var live = m.ltp + 2.5;
  var r = withPrice(m, live);
  assert.equal(r.ltp, Math.round(live * 100) / 100);
  assert.equal(r.posPct, Math.round(((live - r.low) / (r.high - r.low)) * 100));
  (r.resistance || []).concat(r.support || []).forEach(function(x){
    assert.equal(x.distPct, Math.round(((x.level - live) / live) * 10000) / 100);
  });
  assert.equal(withPrice(m, null), m, "no price: unchanged");
  var above = withPrice(m, m.high + 10);
  assert.equal(above.high, Math.round((m.high + 10) * 100) / 100, "a new high extends the box");
  assert.equal(above.highOn, "Today");
  var sr = read("src/screens/StockRange.jsx");
  assert.ok(sr.indexOf("withPrice(d.range3m, ltp)") > 0, "screen passes the header ltp");
});

test("Portfolio: bundled (not lazy), live LTP else the typed price", function(){
  var app = read("src/App.jsx");
  assert.ok(app.indexOf('import PortfolioTracker from "./screens/portfolio/PortfolioTracker";') > 0);
  assert.ok(app.indexOf('tab=="portfolio"? <PortfolioTracker') > 0);
  var rows = holdingRows([{ id:1, symbol:"PFC", qty:10, avgBuyPrice:300, currentPrice:290 }, { id:2, symbol:"TCS", qty:2, avgBuyPrice:3000, currentPrice:3100 }],
    { PFC:{ price:303.75, change:1.5, status:"DELAYED" } });
  assert.equal(rows[0].ltp, 303.75); assert.equal(rows[0].live, true); assert.equal(rows[0].pnl, 37.5); assert.equal(rows[0].dayPnl, 15);
  assert.equal(rows[1].ltp, 3100); assert.equal(rows[1].live, false);
  var t = portfolioTotals(rows);
  assert.equal(t.invested, 9000); assert.equal(t.value, 9237.5); assert.equal(t.pnl, 237.5); assert.equal(t.dayPnl, 15);
  assert.ok(app.indexOf('setSlow(true); }, 8000)') > 0, "loader never spins forever");
  assert.ok(app.indexOf("function lazyR(load)") > 0, "lazy screens retry once after a deploy");
});

test("More menu: exactly 5 tools, the same on phone and laptop; old ids open the right workspace", async function(){
  var nav = read("src/components/MainNav.jsx");
  var items = nav.slice(nav.indexOf("export var MORE_ITEMS"), nav.indexOf("export function moreItemsFor"));
  // Dec 24 (his ask): the 5 tools plus the full Disclaimer page.
  assert.equal((items.match(/\{ label:/g) || []).length, 6);
  ["Paper Trading & Journal", "Market Heatmap & Sector Rotation", "Economic Calendar & Corporate Actions", "Trading Calculators", "Settings & Subscription", "Disclaimer"].forEach(function(l){ assert.ok(items.indexOf(l) > 0, l); });
  var ws = read("src/screens/Workspaces.jsx");
  ["paper:[\"practice\"", "journal:[\"practice\"", "marketheatmap:[\"heatrotation\"", "rotation:[\"heatrotation\"", "econcalendar:[\"calendar\"", "settings:[\"account\"", "sub:[\"account\""].forEach(function(a){ assert.ok(ws.indexOf(a) > 0, a); });
});

test("calculators: brokerage, position size and margin maths", function(){
  var b = brokerageCalc("intraday", 100, 102, 1000);
  assert.equal(b.brokerage, 40); // 0.03% of 1 lakh = 30 > 20 cap, both legs
  assert.equal(b.stt, 25.5);     // 0.025% of 1,02,000 sell side
  assert.ok(b.total > b.brokerage + b.stt && b.net < b.gross);
  var o = brokerageCalc("options", 100, 120, 75);
  assert.equal(o.brokerage, 40);
  assert.equal(o.stt, 13.5);     // 0.15% of 9,000 sell premium
  assert.equal(brokerageCalc("intraday", 0, 1, 1), null);
  var p = positionSize(100000, 1, 303.75, 298, null);
  assert.equal(p.qty, 173); assert.equal(p.riskAmount, 1000);
  assert.equal(positionSize(100000, 1, 300, 290, 50).qty, 100, "rounded to whole lots");
  var m = marginCalc(303.75, 100, 20, 5000);
  assert.equal(m.margin, 6075); assert.equal(m.leverage, 5); assert.equal(m.shortfall, 1075); assert.equal(m.maxQty, 82);
});

test("desktop 2-column layouts exist for Options, News and Range Intelligence", function(){
  assert.ok(read("src/screens/OptionsIntelPro.jsx").indexOf("data-testid=\"options-dashboard\"") > 0);
  assert.ok(read("src/screens/News.jsx").indexOf("minmax(0, 65fr) minmax(300px, 35fr)") > 0);
  assert.ok(read("src/screens/StockRange.jsx").indexOf("data-testid=\"range-grid\"") > 0);
  var m = sectorMentions([{ title:"IT stocks rise as Infosys gains" }, { title:"Is it a good day? Banks slip" }, { title:"Crude oil jumps" }]);
  assert.equal(m.IT, 1); assert.equal(m.BANK, 1); assert.equal(m.ENERGY, 1); assert.equal(m.AUTO, 0);
});

test("new files follow the code rules", function(){
  ["src/components/GlobalHeader.jsx", "src/screens/Workspaces.jsx", "src/screens/TradingCalculators.jsx", "src/utils/tradeCalc.js",
   "src/screens/portfolio/PortfolioTracker.jsx", "src/utils/portfolioMath.js", "src/screens/options/ChainPreview.jsx",
   "src/screens/news/NewsSidePanel.jsx", "src/screens/news/newsImpact.js"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf(String.fromCharCode(96)) < 0, f + " backtick");
    assert.ok(!/===|!==/.test(s), f + " triple equals");
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " ASCII only");
    assert.ok(!/\b(buy now|sell now|target price|guaranteed|recommend)/i.test(s), f + " data-only wording");
  });
});
