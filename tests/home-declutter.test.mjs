// Home declutter + heatmaps + global theme (Dec 2026).
// Pure helpers and static checks only (no React needed to run).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { heatBucket, heatColor, pctLabel, sectorTiles, topMovers, HOME_SECTORS } from "../src/screens/home/heatColor.js";
import { THEMES } from "../src/theme/tokens.js";

function read(f){ return fs.readFileSync(f, "utf8"); }

test("heat scale: bright green to deep red, neutral when no data", function(){
  assert.equal(heatBucket(3.2), "up3");
  assert.equal(heatBucket(1.2), "up2");
  assert.equal(heatBucket(0), "flat");
  assert.equal(heatBucket(-0.7), "dn1");
  assert.equal(heatBucket(-4), "dn3");
  assert.equal(heatBucket(null), "none");
  assert.notEqual(heatColor(2.5, "dark").bg, heatColor(2.5, "light").bg);
  assert.equal(pctLabel(1.234), "+1.23%");
  assert.equal(pctLabel(-0.5), "-0.50%");
  assert.equal(pctLabel(null), "--");
});

test("sector tiles: 7 NSE sectors in order, missing ones stay unavailable", function(){
  assert.deepEqual(HOME_SECTORS.map(function(s){ return s.label; }),
    ["NIFTY BANK", "NIFTY IT", "NIFTY AUTO", "NIFTY PHARMA", "NIFTY ENERGY", "NIFTY METAL", "NIFTY FMCG"]);
  var t = sectorTiles([{ sym:"IT", ltp:40000, chgPct:-1.1, date:"2026-12-11" }, { sym:"REALTY", chgPct:2 }]);
  assert.equal(t.length, 7);
  assert.equal(t[1].chgPct, -1.1);
  assert.equal(t[0].chgPct, null);
  assert.equal(sectorTiles(null).filter(function(x){ return x.chgPct != null; }).length, 0);
});

test("top movers: five biggest absolute moves", function(){
  var m = [{ sym:"A", chgPct:1 }, { sym:"B", chgPct:-3 }, { sym:"C", chgPct:2 }, { sym:"D", chgPct:null },
    { sym:"E", chgPct:0.2 }, { sym:"F", chgPct:-0.5 }, { sym:"G", chgPct:4 }];
  assert.deepEqual(topMovers(m, 5).map(function(r){ return r.sym; }), ["G", "B", "C", "A", "F"]);
});

test("theme palettes: crisp light and concept dark navy", function(){
  // Dec 17 2026: white #FFFFFF page with light grey #F8FAFC cards.
  // Dec 18 2026: dark is the concept's dark navy.
  assert.equal(THEMES.light.bg.toLowerCase(), "#ffffff");
  assert.equal(THEMES.light.card.toLowerCase(), "#f8fafc");
  assert.equal(THEMES.dark.bg.toLowerCase(), "#060b18");
  assert.equal(THEMES.dark.card.toLowerCase(), "#0d1628");
  assert.equal(THEMES.light.scheme, "light");
  assert.equal(THEMES.dark.scheme, "dark");
});

test("no screen is forced dark and global CSS follows the theme", function(){
  var app = read("src/App.jsx");
  assert.ok(app.indexOf("<DarkScope>") < 0, "Scanner / Options / More / 360 must follow the app theme");
  assert.ok(app.indexOf("#07111F!important") < 0);
  assert.ok(app.indexOf("rgba(16,27,46,0.9)!important") < 0);
  assert.ok(app.indexOf("var(--bp-bg") >= 0);
  assert.ok(read("src/theme/tokens.js").indexOf("--bp-bg") >= 0);
  assert.ok(read("src/theme/ThemeProvider.jsx").indexOf("resolveTheme(\"dark\")") < 0);
});

test("one Scalper entry: navigation only, none on Home or the mobile top bar", function(){
  ["src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx", "src/components/TopBar.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(!/Launch Scalper|Scalper &#9889;|HomeModePills|onScalp\(/.test(s), f);
  });
  // Dec 18: ONE top nav row (no bottom bar): Home / Markets / Scanner /
  // Options / FII/DII / News / Portfolio / More.
  var bar = read("src/components/MainNav.jsx");
  ["\"Home\"", "\"Markets\"", "\"Scanner\"", "\"Options\"", "\"FII/DII\"", "\"News\"", "\"Portfolio\"", "More &#9662;"].forEach(function(l){ assert.ok(bar.indexOf(l) >= 0, "main nav " + l); });
  assert.ok(bar.indexOf("Scalper &#9889;") < 0);
  var app = read("src/App.jsx");
  assert.ok(app.indexOf("Scalper Mode") >= 0, "Scalper Mode is still one tap away in the menus");
  assert.ok(app.indexOf("background:BLUE,border:\"1px solid \"+BLUE,boxShadow") < 0, "no oversized Scalper pill");
});

test("Home: strip + news after login, a feature grid, no price tables (Dec 18)", function(){
  ["src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx"].forEach(function(f){
    var s = read(f);
    ["MarketNewsTicker", "HomeHub"].forEach(function(n){
      assert.ok(s.indexOf("<" + n) >= 0, f + " needs " + n);
    });
    assert.ok(s.indexOf("<IndexStrip mm={mm} slim={true}") >= 0 || s.indexOf("<TickerBar mm={mm}") >= 0, f + " uses the slim strip (directly or inside TickerBar)");
    assert.ok(!/<HomeSetupsTable|<HomeGainLose|<HomeCprCard|<HomeOptionsMini|<HomeSectorStrip|<HomeNiftyHeatmap|QUICK_CHIPS/.test(s), f + " still has the old price tables or heatmaps");
    assert.ok(s.indexOf("SEBI-registered") < 0, f + " repeats the disclaimer");
  });
  var hub = read("src/screens/home/HomeHub.jsx");
  // Dec 18 (his ask): 4 core tools, then live movers | AI Market Pulse. The
  // Daily Market Banner has its own admin-only screen, not on Home.
  ["<HomeFeatureGrid", "<HomeBreakoutRadar", "<HomeMarketPulse"].forEach(function(n){
    assert.ok(hub.indexOf(n) >= 0, "HomeHub needs " + n);
  });
  assert.ok(hub.indexOf("<HomeFeatureGrid") < hub.indexOf("<HomeBreakoutRadar"), "tools, then live view");
  assert.ok(hub.indexOf("HomeDailyBanner") < 0, "no banner on Home");
  ["<HomeIntelHeader", "<HomeOptionsPulse", "<HomeVoiceCopilot", "<HomeQuickTiles", "<HomeTraderDesk"].forEach(function(n){
    assert.ok(hub.indexOf(n) < 0, "Home stays clean, no " + n);
  });
  var grid = read("src/screens/home/HomeFeatureGrid.jsx");
  assert.equal((grid.match(/\{ id:"/g) || []).length, 4, "exactly 4 core tools");
  assert.ok(grid.indexOf("repeat(4, minmax(0, 1fr))") >= 0, "one row of 4 on laptop");
  assert.ok(!/Chartink|Sensibull|Opstra|StockEdge|Moneycontrol|TradingView|Varsity|Zerodha/.test(grid), "tiles show Breakout Pro's own names only");
  ["\"scan\"", "\"scalper\"", "\"smartwatch\"", "\"optionsintelpro\"", "onOptions"].forEach(function(r){ assert.ok(grid.indexOf(r) >= 0, "tile route " + r); });
  assert.ok(grid.indexOf("\"chart\"") < 0, "no separate Charts card: charts are inside Scalper Mode");
  var more = read("src/App.jsx");
  ["{label:\"Paper Trading\",id:\"paper\"}", "{label:\"Trading Journal\",id:\"journal\"}", "{label:\"Heatmap\",id:\"marketheatmap\"}", "{label:\"Economic Calendar\",id:\"econcalendar\"}", "{label:\"Tools Hub\",id:\"tools\"}", "{label:\"Learn\",id:\"academy\"}"].forEach(function(m){
    assert.ok(more.indexOf(m) >= 0, "secondary tool in the More menu: " + m);
  });
  var pulse = read("src/screens/home/HomeMarketPulse.jsx") + read("src/screens/home/homePulseModel.js");
  assert.ok(!/Bullish|Bearish|\bbuy\b|\bsell\b|signal|prediction/i.test(pulse.replace(/no Bullish \/ Bearish|no buy \/ sell|Bullish \/ Bearish/g, "")), "AI Market Pulse keeps data-only wording");
  var app0 = read("src/App.jsx");
  (grid.match(/tab:"([a-z]+)"/g) || []).forEach(function(m){ var id = m.slice(5, -1); if(id != "options") assert.ok(app0.indexOf("tab==\"" + id + "\"") >= 0, id + " renders a screen"); });
  assert.ok(read("src/App.jsx").indexOf("smartwatch:\"Login to use the Smart Watchlist Bot\"") >= 0);
  assert.ok(read("src/screens/MarketHeatmapLive.jsx").indexOf("<HomeNiftyHeatmap") >= 0, "heatmap lives in More");
  assert.ok(read("src/App.jsx").indexOf("<MarketHeatmapLive onStock={open360}/>") >= 0);
  assert.ok(read("src/screens/Guardian.jsx").indexOf("not SEBI-registered investment advice") < 0);
});

test("routing: every rendered tab is known, so no screen mounts twice", function(){
  var app = read("src/App.jsx");
  var known = app.match(/KNOWN_TABS = \[([^\]]*)\]/)[1];
  var rendered = {};
  (app.match(/\{tab=="[a-z0-9]+"/g) || []).forEach(function(m){ rendered[m.slice(7, -1)] = true; });
  Object.keys(rendered).forEach(function(id){ assert.ok(known.indexOf("\"" + id + "\"") >= 0, id + " missing from KNOWN_TABS"); });
  // A new tab opens at the top; Back restores the scroll the screen had.
  assert.ok(app.indexOf("colScrollRef.current.scrollTop = y") >= 0);
  assert.ok(app.indexOf("(scrollMem.current[tab] || 0) : 0") >= 0);
});

test("new Home files follow the repo rules", function(){
  ["src/components/BrandLogo.jsx", "src/screens/home/heatColor.js", "src/screens/home/HeatLegend.jsx",
   "src/screens/home/HomeNiftyHeatmap.jsx", "src/screens/home/HomeSectorStrip.jsx", "src/screens/home/HomeSetupsTable.jsx",
   "src/screens/home/HomeGainLose.jsx", "src/screens/home/HomeOptionsMini.jsx", "src/screens/home/homeCleanModel.js",
   "src/screens/MarketHeatmapLive.jsx", "src/components/IndexStrip.jsx", "src/screens/home/HomeCprCard.jsx",
   "src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx", "src/screens/home/HomeHub.jsx",
   "src/screens/home/HomeIntelHeader.jsx", "src/screens/home/HomeBreakoutRadar.jsx", "src/screens/home/HomeOptionsPulse.jsx",
   "src/screens/home/HomeVoiceCopilot.jsx", "src/screens/home/HomeQuickTiles.jsx", "src/screens/home/homeHubModel.js"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("\u0060") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
    assert.ok(s.length <= 14500, f + " is " + s.length + " bytes");
    assert.ok(!/Buy now|Sell now|Place order|Math\.random/i.test(s), f);
  });
});

test("Dec 18: ONE top nav row on laptop and phone, no duplicate bars", function(){
  var app = read("src/App.jsx");
  assert.ok(app.indexOf('<MainNav variant="header"') > 0, "laptop header has the one nav row");
  assert.ok(app.indexOf('<MainNav variant="row"') > 0, "phone / tablet screens have the one nav row");
  assert.ok(app.indexOf("<TabBar") < 0 && app.indexOf("<SectionTabs") < 0, "no bottom bar, no second tab row");
  assert.ok(app.indexOf('{label:"Markets",id:"markets"') < 0 && app.indexOf('{label:"Market Pulse",id:"markets"}') < 0, "Markets is not repeated in the menus");
  ["src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf("<SectionTabs") < 0, f + " has no second tab row");
  });
  assert.ok(read("src/screens/home/ProHomeTerminal.jsx").indexOf("props.user && tablet ? <div style={{marginBottom:8}}><MainNav") > 0, "laptop Home draws no extra row");
});

test("Dec 18: breaking news shows one headline at a time, every 10 seconds", function(){
  var s = read("src/components/MarketNewsTicker.jsx");
  assert.ok(s.indexOf("bpNewsRun") < 0 && s.indexOf("translateX") < 0, "no scrolling marquee");
  assert.ok(s.indexOf("export var ROTATE_MS = 10000;") >= 0, "10 seconds");
  assert.ok(s.indexOf("return (i + 1) % count;") > 0, "loops back to the first headline");
});

test("Dec 18: the 4 tool cards match the panels and open on click", function(){
  var g = read("src/screens/home/HomeFeatureGrid.jsx");
  assert.ok(g.indexOf('borderTop:"2px solid " + col,borderRadius:6') > 0, "same 2px top rule and corners as the panels");
  assert.ok(g.indexOf("onClick={function(){ open(f); }}") > 0, "one tap opens the tool");
  assert.ok(g.indexOf("boxShadow") < 0, "no mixed shadow style");
});

test("Dec 18: one size and bold weight for every market number", function(){
  var n = read("src/theme/numeric.js");
  assert.ok(n.indexOf('fontVariantNumeric:"tabular-nums", fontSize:NUM_SIZE, fontWeight:NUM_WEIGHT') > 0);
  ["src/components/IndexStrip.jsx", "src/screens/home/HomeBreakoutRadar.jsx", "src/screens/home/HomeMarketPulse.jsx"].forEach(function(f){
    assert.ok(read(f).indexOf("...NUM,") > 0, f + " uses the shared number style");
  });
});
