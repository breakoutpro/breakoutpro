// Home declutter + heatmaps + global theme (Dec 2026).
// Pure helpers and static checks only (no React needed to run).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { heatBucket, heatColor, pctLabel, sectorTiles, topMovers, QUICK_CHIPS, HOME_SECTORS } from "../src/screens/home/heatColor.js";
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
  assert.deepEqual(QUICK_CHIPS, ["RELIANCE", "HDFCBANK", "TCS", "ICICIBANK", "INFY"]);
});

test("theme palettes: crisp light and pitch dark", function(){
  assert.equal(THEMES.light.bg.toLowerCase(), "#f8fafc");
  assert.equal(THEMES.light.card.toLowerCase(), "#ffffff");
  assert.equal(THEMES.dark.bg.toLowerCase(), "#090d16");
  assert.equal(THEMES.dark.card.toLowerCase(), "#111827");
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

test("one Scalper button: navigation only, none on Home or the mobile top bar", function(){
  ["src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx", "src/components/TopBar.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(!/Launch Scalper|Scalper &#9889;|HomeModePills|onScalp\(/.test(s), f);
  });
  assert.ok(read("src/components/TabBar.jsx").indexOf("Scalper &#9889;") >= 0);
  assert.ok(read("src/App.jsx").indexOf("{label:\"Scalper \\u26A1\",id:\"scalper\"") >= 0);
});

test("Home: hero search, two heatmaps, top movers, news ticker, no own disclaimer", function(){
  ["src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx"].forEach(function(f){
    var s = read(f);
    ["HomeHeroSearch", "HomeNiftyHeatmap", "HomeSectorHeatmap", "HomeTopMovers", "MarketNewsTicker", "IndexStrip"].forEach(function(n){
      assert.ok(s.indexOf("<" + n) >= 0, f + " needs " + n);
    });
    assert.ok(s.indexOf("SEBI-registered") < 0, f + " repeats the disclaimer");
    assert.ok(!/HomeOptionsPro|HomeCprCard|HomeSetupsCard|AudioBrief|SebiRaBanner/.test(s), f + " still has heavy tables");
  });
  assert.ok(read("src/screens/Guardian.jsx").indexOf("not SEBI-registered investment advice") < 0);
});

test("routing: every rendered tab is known, so no screen mounts twice", function(){
  var app = read("src/App.jsx");
  var known = app.match(/KNOWN_TABS = \[([^\]]*)\]/)[1];
  var rendered = {};
  (app.match(/\{tab=="[a-z0-9]+"/g) || []).forEach(function(m){ rendered[m.slice(7, -1)] = true; });
  Object.keys(rendered).forEach(function(id){ assert.ok(known.indexOf("\"" + id + "\"") >= 0, id + " missing from KNOWN_TABS"); });
  assert.ok(app.indexOf("colScrollRef.current.scrollTop = 0") >= 0);
});

test("new Home files follow the repo rules", function(){
  ["src/components/BrandLogo.jsx", "src/screens/home/heatColor.js", "src/screens/home/HeatLegend.jsx", "src/screens/home/HomeHeroSearch.jsx",
   "src/screens/home/HomeNiftyHeatmap.jsx", "src/screens/home/HomeSectorHeatmap.jsx", "src/screens/home/HomeTopMovers.jsx",
   "src/screens/home/ProHomeTerminal.jsx", "src/screens/home/EquityHomeMobile.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("\u0060") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
    assert.ok(s.length <= 14500, f + " is " + s.length + " bytes");
    assert.ok(!/Buy now|Sell now|Place order|Math\.random/i.test(s), f);
  });
});
