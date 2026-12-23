// Light theme default, pre-login landing Home, no notification prompts and
// phone polish (Dec 17 2026). Source and pure-function checks only.
// Run: node --test tests/home-light-landing.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { THEMES, loadThemeMode, resolveTheme } from "../src/theme/tokens.js";
import { pointsFor } from "../src/state/marketTickerModel.js";
import { landingText } from "../src/screens/home/homeLandingLang.js";

function read(rel){ return fs.readFileSync(new URL("../" + rel, import.meta.url), "utf8"); }

test("Light is the default theme (Dec 23); soft charcoal Dark is still selectable", function(){
  var store = {};
  globalThis.localStorage = { getItem: function(k){ return store[k] == null ? null : store[k]; }, setItem: function(k, v){ store[k] = String(v); } };
  try{
    assert.equal(loadThemeMode(), "light");
    store.bp_theme = "dark";
    assert.equal(loadThemeMode(), "dark");
  } finally { delete globalThis.localStorage; }
  assert.equal(THEMES.light.bg, "#FFFFFF");
  assert.equal(THEMES.light.card, "#F8FAFC");
  assert.equal(THEMES.light.text1, "#0B1220");
  assert.equal(resolveTheme("nonsense").scheme, "light");
  assert.equal(resolveTheme("amoled").scheme, "dark", "old pitch-black choice gets soft charcoal");
  assert.equal(THEMES.dark.bg, "#12161F");
  var html = read("index.html");
  assert.ok(html.indexOf('name="theme-color" content="#FFFFFF"') >= 0);
  var hdr = read("src/components/GlobalHeader.jsx");
  assert.ok(hdr.indexOf('theme.setTheme(isDark ? "light" : "dark")') >= 0, "header toggle still switches to Dark");
});

test("before login Home is the clean landing page; the pro workspace needs a login", function(){
  var hub = read("src/screens/home/HomeHub.jsx");
  var gate = hub.indexOf("if(!props.user) return <HomeLanding");
  assert.ok(gate > 0, "HomeHub shows HomeLanding when signed out");
  assert.ok(gate < hub.indexOf("<HomeFeatureGrid"), "landing returns before the workspace");
  var land = read("src/screens/home/HomeLanding.jsx");
  ["landing-hero", "props.onLogin", "<LandingFeatureGrid", "<LandingWhy"].forEach(function(s){ assert.ok(land.indexOf(s) >= 0, s); });
  ["landing-cta", "HomeFeatureGrid", "HomeDailyBanner", "TickerBar", "MarketNewsTicker"].forEach(function(s){ assert.ok(land.indexOf(s) < 0, "Dec 18: landing must not show " + s); });
  var mob = read("src/screens/home/EquityHomeMobile.jsx");
  assert.ok(mob.indexOf("{!guest ? <TickerBar") > 0 && mob.indexOf("{!guest ? <MarketNewsTicker") > 0, "phone: ticker and news after login only");
  var pro = read("src/screens/home/ProHomeTerminal.jsx");
  assert.ok(pro.indexOf("{props.user ? <IndexStrip") > 0 && pro.indexOf("{props.user ? <MarketNewsTicker") > 0, "laptop: ticker and news after login only");
  assert.ok(read("src/screens/home/ProHomeTerminal.jsx").indexOf("onLogin={props.onLogin}/>") > 0);
  assert.ok(read("src/screens/home/EquityHomeMobile.jsx").indexOf("onLogin={props.onLogin}/>") > 0);
});

test("landing text exists in English, Telugu and Hindi", function(){
  var en = landingText("en"), te = landingText("te"), hi = landingText("hi");
  assert.equal(en.cta, "Login / Get Started Free");
  assert.notEqual(te.cta, en.cta);
  assert.notEqual(hi.title, en.title);
  Object.keys(en).forEach(function(k){ assert.ok(te[k] && hi[k], k); });
});

test("no screen asks for notification permission on its own", function(){
  var app = read("src/App.jsx");
  assert.ok(app.indexOf("notif.title") < 0 && app.indexOf("Enable Alert Notifications") < 0);
  assert.ok(app.indexOf("requestPermission") < 0);
});

test("phones: radar signal tags sit on their own line and the header cannot overlap", function(){
  var radar = read("src/screens/home/HomeBreakoutRadar.jsx");
  // Dec 18: tags always get their own full-width line, so the 360 button never sits on them.
  assert.ok(radar.indexOf('gridColumn:"1 / -1"') > 0);
  assert.ok(radar.indexOf("{tags}") > 0);
  var mob = read("src/screens/home/EquityHomeMobile.jsx");
  assert.ok(mob.indexOf('flex:"1 1 auto",overflow:"hidden"') > 0 && mob.indexOf("gap:2,flexShrink:0") > 0);
});

test("ticker points always agree with the % change", function(){
  assert.ok(Math.abs(pointsFor(100, 1, 99) - 1) < 1e-9);                  // feed agrees: keep its points
  var p = pointsFor(25660.25, -0.03, 25931.5);                              // feed disagrees (live Dec 17)
  assert.ok(p < 0 && p > -10, "points follow the % change: " + p);
  var b = pointsFor(63579.75, 0.52, 64391.6);
  assert.ok(b > 0, "green % never shows negative points: " + b);
  assert.equal(pointsFor(100, null, 99), null);
});

test("repo rules on new files", function(){
  ["src/screens/home/HomeLanding.jsx", "src/screens/home/homeLandingLang.js", "src/theme/tokens.js"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf(String.fromCharCode(96)) < 0, f + " backtick");
    assert.ok(s.indexOf("===") < 0, f + " triple equals");
    assert.ok(/^[\x00-\x7F]*$/.test(s), f + " ASCII only");
  });
});
