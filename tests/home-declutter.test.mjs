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

test("theme palettes: crisp light and soft charcoal dark", function(){
  // Dec 17 2026: white #FFFFFF page with light grey #F8FAFC cards.
  // Dec 23 2026: dark is soft charcoal (#12161F page, #1B2230 cards, #2A3447 borders, #F1F5F9 text).
  assert.equal(THEMES.light.bg.toLowerCase(), "#ffffff");
  assert.equal(THEMES.light.card.toLowerCase(), "#f8fafc");
  assert.equal(THEMES.dark.bg.toLowerCase(), "#12161f");
  assert.equal(THEMES.dark.card.toLowerCase(), "#1b2230");
  assert.equal(THEMES.dark.border.toLowerCase(), "#2a3447");
  assert.equal(THEMES.dark.text1.toLowerCase(), "#f1f5f9");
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
  // Dec 24 follow-up (his ask): the one nav = Home / Markets / Scanner / Watchlist / More, like the
  // phone's bottom bar; Options, FII / DII, News and Portfolio sit in More.
  var bar = read("src/components/MainNav.jsx");
  ["\"Home\"", "\"Markets\"", "\"Scanner\"", "\"Watchlist\"", "\"Options\"", "\"FII / DII\"", "\"News\"", "\"Portfolio\"", "More \\u25BE"].forEach(function(l){ assert.ok(bar.indexOf(l) >= 0, "main nav " + l); });
  assert.ok(bar.indexOf("Scalper &#9889;") < 0);
  var app = read("src/App.jsx");
  assert.ok(app.indexOf("Scalper Mode") >= 0, "Scalper Mode is still one tap away in the menus");
  assert.ok(app.indexOf("background:BLUE,border:\"1px solid \"+BLUE,boxShadow") < 0, "no oversized Scalper pill");
});

test("Home: his Dec 25 order after login, no price tables", function(){
  ["src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx"].forEach(function(f){
    var s = read(f);
    ["HomeHub"].forEach(function(n){
      assert.ok(s.indexOf("<" + n) >= 0, f + " needs " + n);
    });
    assert.ok(!/<HomeSetupsTable|<HomeGainLose|<HomeCprCard|<HomeOptionsMini|<HomeSectorStrip|<HomeNiftyHeatmap|QUICK_CHIPS|<MarketNewsTicker|<HomeFeatureGrid/.test(s), f + " still has old Home blocks");
    assert.ok(s.indexOf("SEBI-registered") < 0, f + " repeats the disclaimer");
  });
  var hub = read("src/screens/home/HomeHub.jsx");
  // Dec 25 (his ask): ticker, Range | Mood | Breakouts, Expiry | Results, Why is it moving?, bottom features - in this order.
  var order = ["<HomeTicker", "<HomeRow1", "<HomeRow2", "<HomeWhyMoving", "<HomeBottomFeatures"].map(function(n){ var i = hub.indexOf(n); assert.ok(i >= 0, "HomeHub needs " + n); return i; });
  for(var k = 1; k < order.length; k++) assert.ok(order[k] > order[k - 1], "Home order");
  ["<HomeQuickLinks", "<HomeNews", "<HomeSignalRows", "<TopSecurities"].forEach(function(n){ assert.ok(hub.indexOf(n) < 0, "Dec 25: not on Home any more: " + n); });
  assert.ok(hub.indexOf("HomeDailyBanner") < 0, "no banner on Home");
  ["<HomeIntelHeader", "<HomeOptionsPulse", "<HomeVoiceCopilot", "<HomeQuickTiles", "<HomeTraderDesk", "<HomeFeatureGrid", "<HomeMarketPulse"].forEach(function(n){
    assert.ok(hub.indexOf(n) < 0, "Home stays clean, no " + n);
  });
  // Dec 23 audit: More (laptop dropdown and phone side menu) = the same 5 workspaces.
  var more = read("src/components/MainNav.jsx");
  ["id:\"practice\"", "id:\"heatrotation\"", "id:\"calendar\"", "id:\"calculators\"", "id:\"account\""].forEach(function(m){
    assert.ok(more.indexOf(m) >= 0, "secondary tool in the More menu: " + m);
  });
  assert.ok(read("src/App.jsx").indexOf("var navItems=moreItemsFor().map(") > 0, "phone side menu = the same More list as the laptop");
  var pulse = read("src/screens/home/HomeMarketPulse.jsx") + read("src/screens/home/homePulseModel.js");
  assert.ok(!/Bullish|Bearish|\bbuy\b|\bsell\b|signal|prediction/i.test(pulse.replace(/no Bullish \/ Bearish|no buy \/ sell|Bullish \/ Bearish/g, "")), "AI Market Pulse keeps data-only wording");
  var app0 = read("src/App.jsx");
  var ws0 = read("src/screens/Workspaces.jsx");
  ["scalper", "voice", "portfolio"].forEach(function(id){ assert.ok(app0.indexOf("tab==\"" + id + "\"") >= 0 || ws0.indexOf(id + ":[") >= 0, id + " renders a screen"); });
  assert.ok(read("src/App.jsx").indexOf("smartwatch:\"Login to use the Smart Watchlist Bot\"") >= 0);
  assert.ok(read("src/screens/MarketHeatmapLive.jsx").indexOf("<HomeNiftyHeatmap") >= 0, "heatmap lives in More");
  assert.ok(read("src/App.jsx").indexOf("<MarketHeatmapLive onStock={openRange}/>") >= 0);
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
  assert.ok(read("src/components/GlobalHeader.jsx").indexOf('<MainNav variant="header"') > 0, "laptop header has the one nav row");
  // Dec 24 follow-up (his ask): phone / tablet have no top tab row; the bottom bar is the one nav.
  assert.ok(app.indexOf('<MainNav variant="row"') < 0, "no top tab row on phone / tablet");
  assert.ok(app.indexOf("!isDesktop && showMainNav(user) && !full ? <BottomNav") > 0, "phone / tablet use the one bottom bar");
  assert.ok(app.indexOf("<TabBar") < 0 && app.indexOf("<SectionTabs") < 0, "no bottom bar, no second tab row");
  assert.ok(app.indexOf('{label:"Markets",id:"markets"') < 0 && app.indexOf('{label:"Market Pulse",id:"markets"}') < 0, "Markets is not repeated in the menus");
  ["src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf("<SectionTabs") < 0, f + " has no second tab row");
  });
  assert.ok(read("src/screens/home/ProHomeTerminal.jsx").indexOf("<MainNav") < 0, "Home draws no extra row (the app shell draws the one tab row)");
});

test("Dec 18: breaking news shows one headline at a time, every 10 seconds", function(){
  var s = read("src/components/MarketNewsTicker.jsx");
  assert.ok(s.indexOf("bpNewsRun") < 0 && s.indexOf("translateX") < 0, "no scrolling marquee");
  assert.ok(s.indexOf("export var ROTATE_MS = 10000;") >= 0, "10 seconds");
  assert.ok(s.indexOf("return (i + 1) % count;") > 0, "loops back to the first headline");
});

test("Dec 18: the tool cards match the panels and open on click", function(){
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

test("Dec 18 round 5: minimal status dot, green open / red closed, with a tooltip", function(){
  var d = read("src/components/MarketStatusDot.jsx");
  assert.ok(d.indexOf("{mkt.label}</span>") < 0, "no text pill");
  assert.ok(d.indexOf('"#16A34A"') > 0 && d.indexOf('"#DC2626"') > 0, "green and red");
  assert.ok(d.indexOf("title={tip}") > 0, "hover tooltip");
  assert.ok(read("src/components/GlobalHeader.jsx").indexOf("onClick={function(){ props.setTab(\"home\"); }}/>\n        <MarketStatusDot/>") > 0, "laptop: dot right after the logo");
});

test("Dec 18 round 5 + Dec 22: breaking news shows the full headline with a 10s countdown ring next to the time", function(){
  var s = read("src/components/MarketNewsTicker.jsx");
  assert.ok(s.indexOf("WebkitLineClamp") < 0, "full headline, no 2-line cut (Dec 22)");
  var ring = s.indexOf("<CountdownRing"), age = s.indexOf("newsAgo(cur.pubDate, now)"), title = s.indexOf('data-testid="news-full-title"');
  assert.ok(age > 0 && ring > age && title > ring, "ring sits next to the news time, above the headline (Dec 22)");
  assert.ok(s.indexOf("<CountdownRing") > 0 && s.indexOf("strokeDashoffset") > 0, "countdown ring");
  assert.ok(s.indexOf("height:32,") < 0, "bar is no longer fixed to one line");
});

test("Dec 25: Home has no editorial feed; the signal rows file keeps its own rules", function(){
  var hub = read("src/screens/home/HomeHub.jsx");
  assert.ok(hub.indexOf("<HomeNews") < 0 && hub.indexOf("<HomeSignalRows") < 0, "Home = his Dec 25 order only");
  var rows = read("src/screens/home/HomeSignalRows.jsx");
  assert.ok(rows.indexOf("Live Breakout Signals") > 0 && rows.indexOf("Bullish Swing Picks") > 0);
  assert.ok(rows.indexOf('go("scan")') > 0 && rows.indexOf('go("swing")') > 0 && rows.indexOf('go("sub")') > 0, "heads open Scanner / Swing, lock line opens plans");
  assert.ok(rows.indexOf("borderRadius") < 0, "borderless rows, no card box");
  assert.ok(read("src/App.jsx").indexOf("tab==\"swing\"") > 0, "swing screen is routed");
});

test("Dec 18 round 5: swing filters are data only (no buy / sell / target)", async function(){
  var m = await import("../src/screens/home/swingModel.js");
  var large = [
    { sym:"AAA", ltp:110, chgPct:1.2, ema20:105, ema50:100, rsi14:60, atrMove:1.4, chg5d:3, cap:"large" },
    { sym:"BBB", ltp:90, chgPct:0.5, ema20:95, ema50:100, rsi14:40, atrMove:0.2, chg5d:-1, cap:"large" }
  ];
  var mid = [ { sym:"CCC", ltp:52, chgPct:2, ema20:50, ema50:48, rsi14:75, atrMove:1.1, chg5d:5, cap:"mid" } ];
  var rows = m.swingTop(large, mid);
  assert.deepEqual(rows.map(function(r){ return r.sym; }), ["AAA"]);
  var all = read("src/screens/home/swingModel.js") + read("src/screens/home/HomeSwingCard.jsx") + read("src/screens/SwingScreen.jsx");
  assert.ok(!/Bullish|Bearish|\bbuy\b|\bsell\b|target|stop ?loss|signal|profit/i.test(all.replace(/No buy \/ sell \/ target/g, "").replace(/Bullish Swing Picks/g, "")), "data-only wording");
  ["src/screens/home/swingModel.js", "src/screens/home/HomeSwingCard.jsx", "src/screens/SwingScreen.jsx", "src/components/MarketStatusDot.jsx", "src/components/MarketNewsTicker.jsx", "api/scanner-data.js"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("\u0060") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
  });
});

test("Dec 18 round 5: AI Market Pulse is one compact strip of 3 data cells", async function(){
  var m = await import("../src/screens/home/homePulseModel.js");
  var cells = m.pulseStrip({ ltp:26000, chgPct:0.5 }, [], { state:"live", data:{ fii:{ net:-1200 }, dii:{ net:900 } } }, { pcr:0.93 });
  assert.deepEqual(cells.map(function(x){ return x.id; }), ["nifty", "flow", "pcr"]);
  assert.equal(cells[2].value, "0.93");
  assert.equal(cells[2].sub, "Data Only");
  var none = m.pulseStrip(null, [], null, null);
  none.forEach(function(x){ assert.equal(x.value, null); });
  var p = read("src/screens/home/HomeMarketPulse.jsx");
  assert.ok(p.indexOf("<HubCard") < 0, "no big card");
  assert.ok(p.indexOf("Data unavailable") > 0);
});

test("Dec 18 round 5: scanner API adds ATR 14 and a mid-cap universe", function(){
  var s = read("api/scanner-data.js");
  assert.ok(s.indexOf("atr14: atr14") > 0 && s.indexOf("atrMove:") > 0);
  assert.ok(s.indexOf("var MIDCAPS = [") > 0 && s.indexOf('uni == "midcap"') > 0);
  assert.ok(read("src/state/liveFeeds.js").indexOf('"/api/scanner-data?universe=midcap"') > 0);
});

test("Dec 19: small BREAKING tag, bigger headline, pulse cells full width on phone", function(){
  var s = read("src/components/MarketNewsTicker.jsx");
  assert.ok(s.indexOf(': "MARKET BREAKING"}') < 0 && s.indexOf('aria-label="Open Market News Reader"') < 0, "no big red label block");
  assert.ok(s.indexOf('data-testid="news-breaking-tag"') > 0 && s.indexOf("fontSize:9,fontWeight:900") > 0, "small BREAKING tag");
  assert.ok(s.indexOf("fontSize:props.compact ? 14 : 15,fontWeight:700") > 0, "bigger headline text");
  var p = read("src/screens/home/HomeMarketPulse.jsx");
  assert.ok(p.indexOf('flex:compact ? "1 1 100%" : 1,width:compact ? "100%" : "auto"') > 0, "phone pulse cells take the full width");
});
