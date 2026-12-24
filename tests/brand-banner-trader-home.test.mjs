// One logo everywhere, the Daily Market Banner, Trader Modes on Home and one
// font for words and numbers (Dec 18 2026).
// Run: node --test tests/brand-banner-trader-home.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { brandMarkSvg, brandMarkDataUri, BRAND } from "../src/brand/brandMark.js";
import { buildDaily, dailyTitle, istDateParts, marketTone, isTipHeadline } from "../api/_lib/social/daily.js";
import { dailyPosterTree, DAILY_W, DAILY_H } from "../api/_lib/social/poster.js";
import { dailyCaptions } from "../api/_lib/social/captions.js";
import { traderText } from "../src/screens/home/homeTraderLang.js";
import { requestLearnModule, takeLearnModule } from "../src/learn/learnNav.js";

function read(f){ return readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

function texts(node, out){
  out = out || [];
  if(node == null || node == false) return out;
  if(typeof node == "string" || typeof node == "number"){ out.push(String(node)); return out; }
  if(Array.isArray(node)){ node.forEach(function(n){ texts(n, out); }); return out; }
  if(node.props) texts(node.props.children, out);
  return out;
}

test("one Breakout Pro mark: the app header and the banners draw the same SVG", function(){
  var svg = brandMarkSvg(32);
  assert.ok(svg.indexOf("<svg") == 0 && svg.indexOf("viewBox='0 0 118 101.5'") > 0);
  assert.ok(brandMarkDataUri(64).indexOf("data:image/svg+xml") == 0);
  assert.equal(BRAND.name, "Breakout Pro");
  assert.ok(read("src/components/BrandLogo.jsx").indexOf("brandMarkSvg(s)") > 0, "header uses the shared mark");
  var poster = read("api/_lib/social/poster.js");
  assert.ok(poster.indexOf("brandMarkDataUri(64)") > 0, "posters use the shared mark");
  assert.ok(poster.indexOf("LOGO_SVG") < 0, "no second copy of the logo");
});

test("daily banner data comes only from the feeds; missing data stays missing", function(){
  var empty = buildDaily({}, {}, [], Date.UTC(2026, 11, 18, 12, 0));
  assert.equal(empty.indices.length, 3);
  empty.indices.forEach(function(i){ assert.equal(i.ltp, null); assert.equal(i.changePct, null); });
  assert.equal(empty.breadth, null);
  assert.equal(empty.vix, null);
  assert.equal(empty.usdinr, null);
  assert.deepEqual(empty.gainers, []);
  assert.equal(dailyTitle(empty).main, "UPDATE");
  var shown = texts(dailyPosterTree(empty)).join(" | ");
  assert.ok(shown.indexOf("Data unavailable") >= 0, "empty feeds say Data unavailable");
  assert.ok(shown.indexOf("Not investment advice") >= 0, "disclaimer on the banner");
  assert.ok(shown.indexOf("breakoutpro.in") >= 0);
  assert.equal(DAILY_W, 1080);
  assert.equal(DAILY_H, 1350);
});

test("daily banner title follows NIFTY's sign and the session", function(){
  var q = { NIFTY:{ price:100, changePct:0.8, asOf:Date.UTC(2026, 11, 18, 10, 0) } };
  var closed = buildDaily(q, {}, [], Date.UTC(2026, 11, 18, 14, 0)); // 7:30 PM IST
  assert.equal(closed.live, false);
  assert.equal(dailyTitle(closed).main, "ENDS HIGHER");
  assert.equal(closed.indices[0].ltp, 100);
  assert.equal(marketTone(-0.3), "down");
  assert.equal(marketTone(0.01), "flat");
  var p = istDateParts(Date.UTC(2026, 11, 18, 10, 0));
  assert.equal(p.date, "18-12-2026");
  assert.equal(p.time, "3:30 PM IST");
  var cap = dailyCaptions(closed);
  assert.ok(cap.en.indexOf("breakoutpro.in") >= 0);
});

test("banner headlines: news only, no buy or sell tips, short enough for two lines", function(){
  assert.ok(isTipHeadline("Top stocks to buy for 2027"));
  assert.ok(isTipHeadline("Should you buy, book profits or hold?"));
  assert.ok(!isTipHeadline("BSE overhauls transaction charges from January 2027"));
  var b = buildDaily({}, {}, [
    { title:"Top stocks to buy this week", source:"X Markets" },
    { title:"Upcoming PSU IPOs in 2027: SECL, NLC India, IIFCL - Tentative timeline, issue size, dividend policy, and other details", source:"Livemint Markets" }
  ], Date.now());
  assert.equal(b.heads.length, 1);
  assert.ok(b.heads[0].t.length <= 70);
  assert.equal(b.heads[0].src, "Livemint");
});

test("news-poster serves kind=daily as PNG and JSON for the Home bar", function(){
  var api = read("api/social/news-poster.js");
  assert.ok(api.indexOf("q.kind == \"daily\"") > 0);
  assert.ok(api.indexOf("buildDailyPayload") > 0);
  var eng = read("api/_lib/social/engine.js");
  assert.ok(eng.indexOf("export async function buildDailyPayload") >= 0);
  assert.ok(eng.indexOf("no_market_data") > 0);
});

test("Daily Market Banner (Download / Share) has its own admin-only screen, not on Home; nothing is posted", function(){
  var bar = read("src/screens/home/HomeDailyBanner.jsx");
  assert.ok(bar.indexOf("/api/social/news-poster?kind=daily&format=json") > 0);
  ["daily-banner-download", "daily-banner-share", "navigator.share", "a.download", "<BrandMark"].forEach(function(s){ assert.ok(bar.indexOf(s) >= 0, s); });
  assert.ok(!/method:\s*"POST"|publish|webhook/i.test(bar), "the bar never posts anywhere");
  var hub = read("src/screens/home/HomeHub.jsx");
  assert.ok(hub.indexOf("<HomeDailyBanner") < 0, "Dec 18: the banner is not on Home");
  var scr = read("src/screens/DailyBannerScreen.jsx");
  assert.ok(scr.indexOf("props.isAdmin ? <HomeDailyBanner") > 0, "banner screen is for the admin only");
  var app = read("src/App.jsx");
  assert.ok(app.indexOf('{tab=="banner"    ? <DailyBannerScreen isAdmin={isAdmin}') > 0, "banner screen is routed");
  // Dec 23 audit: More keeps only 5 tools; the admin-only banner entry sits in Settings & Subscription > All tools.
  assert.ok(app.indexOf('if(props.isAdmin) sections[sections.length - 1].items.splice(0, 0, {id:"banner"') > 0, "All tools entry for the admin only");
  var nav = read("src/components/MainNav.jsx");
  assert.ok(nav.indexOf('id:"banner"') < 0, "not in the 5-tool More menu");
  assert.ok(read("src/screens/home/HomeLanding.jsx").indexOf("<HomeDailyBanner") < 0, "no poster before login");
});

test("Trader Modes: Scalping, F&O, Swing, Delivery and Learn tabs open real screens", function(){
  var q = read("src/screens/home/HomeQuickTiles.jsx");
  ["\"scalp\"", "\"fno\"", "\"swing\"", "\"delivery\"", "\"learn\""].forEach(function(m){ assert.ok(q.indexOf(m) > 0, m); });
  assert.ok(q.indexOf("bp_home_mode") > 0, "last mode remembered");
  var app = read("src/App.jsx");
  var known = app.match(/KNOWN_TABS = \[([^\]]*)\]/)[1];
  var routes = (q.match(/go\("([a-z0-9]+)"\)/g) || []).map(function(m){ return m.slice(4, -2); });
  assert.ok(routes.length >= 20, "about 6 keys per mode");
  routes.forEach(function(r){
    assert.ok(known.indexOf("\"" + r + "\"") >= 0, r + " is a known tab");
    var ws = read("src/screens/Workspaces.jsx");
    assert.ok(app.indexOf("tab==\"" + r + "\"") >= 0 || ws.indexOf(r + ":[") >= 0, r + " renders a screen");
  });
  assert.ok(q.indexOf("onOptions(null)") > 0, "F&O opens Options Lab");
  assert.ok(q.indexOf("requestLearnModule(m.id)") > 0, "Learn keys open the module");
});

test("Learn keys land straight in the module, once", function(){
  requestLearnModule("scalping");
  assert.equal(takeLearnModule(), "scalping");
  assert.equal(takeLearnModule(), null);
  requestLearnModule("not-a-module");
  assert.equal(takeLearnModule(), null);
  assert.ok(read("src/screens/Learn.jsx").indexOf("useState(takeLearnModule)") > 0);
});

test("Trader Modes and banner text exist in English, Telugu and Hindi", function(){
  var en = traderText("en"), te = traderText("te"), hi = traderText("hi");
  Object.keys(en).forEach(function(k){
    assert.ok(te[k], "te " + k);
    assert.ok(hi[k], "hi " + k);
  });
  assert.equal(en.bNone, "Data unavailable");
  assert.notEqual(te.dLearn, en.dLearn);
});

function walk(dir, out){
  readdirSync(dir).forEach(function(n){
    var p = dir + "/" + n;
    if(statSync(p).isDirectory()) walk(p, out);
    else if(/\.(jsx|js)$/.test(n)) out.push(p);
  });
  return out;
}

test("words and numbers use the same app font (no separate monospace face)", function(){
  var ui = read("src/screens/home/HomeUi.jsx");
  assert.ok(ui.indexOf("export var MONO = \"inherit\"") > 0);
  assert.ok(ui.indexOf("fontVariantNumeric:\"tabular-nums\"") > 0, "numbers still line up");
  var root = new URL("../src", import.meta.url).pathname;
  walk(root, []).forEach(function(f){
    if(/ErrorBoundary\.jsx$/.test(f)) return;
    assert.ok(readFileSync(f, "utf8").indexOf("fontFamily:\"monospace\"") < 0, f + " still uses monospace");
  });
  assert.ok(read("index.html").indexOf("font-variant-numeric: tabular-nums") > 0);
});

test("new and changed files follow the repo rules", function(){
  ["src/brand/brandMark.js", "src/components/BrandLogo.jsx", "src/screens/home/HomeDailyBanner.jsx",
   "src/screens/home/HomeQuickTiles.jsx", "src/screens/home/homeTraderLang.js", "src/learn/learnNav.js",
   "src/screens/home/HomeHub.jsx", "src/screens/home/HomeLanding.jsx", "api/_lib/social/daily.js",
   "api/_lib/social/poster.js", "api/_lib/social/engine.js", "api/social/news-poster.js"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("\u0060") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
    assert.ok(!/Math\.random|Buy now|Sell now|Place order/i.test(s), f);
  });
});
