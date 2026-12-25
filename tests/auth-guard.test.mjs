// Strict login guard for Pro tabs, compact phone header with the market pill
// in the ticker bar, and a clean Options subtitle (Dec 18 2026).
// Run: node --test tests/auth-guard.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { needsLogin, loginReasonFor, showBottomNav, showMainNav, PUBLIC_TABS, LOCKED_REASON } from "../src/state/authGate.js";

function read(rel){ return fs.readFileSync(new URL("../" + rel, import.meta.url), "utf8"); }

test("signed out, only Home is open; every Pro tab needs a login", function(){
  assert.deepEqual(Object.keys(PUBLIC_TABS), ["home"]);
  assert.equal(needsLogin("home", null), false);
  ["scalper", "scan", "optionsintelpro", "more", "guardian", "rangeintel", "settings", "alerts"].forEach(function(t){
    assert.equal(needsLogin(t, null), true, t);
    assert.equal(needsLogin(t, { id:"u1" }), false, t + " signed in");
  });
  assert.equal(needsLogin("", null), false);
  assert.equal(loginReasonFor("scan", { scan:"Scanner reason" }), "Scanner reason");
  assert.equal(loginReasonFor("options", {}), LOCKED_REASON);
  assert.equal(showBottomNav(null), false);
  assert.equal(showBottomNav({ id:"u1" }), true);
});

test("App routes every locked tab to the login modal and hides the bottom nav before login", function(){
  var app = read("src/App.jsx");
  assert.ok(app.indexOf("if(needsLogin(newTab, userRef.current)){ openLogin(newTab); return; }") > 0, "setTab guard");
  assert.ok(app.indexOf('if(needsLogin(t, userRef.current)) t = "home";') > 0, "back button guard");
  assert.ok(app.indexOf("showMainNav(user)") > 0, "the one nav row only after login");
  assert.equal(showMainNav(null), false);
  assert.equal(showMainNav({ id:"u1" }), true);
  assert.ok(app.indexOf("loginReasonFor(t, LOGIN_TABS)") > 0);
});

test("landing shows the real features as tiles that open login (Dec 18: short and simple)", function(){
  var land = read("src/screens/home/HomeLanding.jsx");
  assert.ok(land.indexOf("<LandingFeatureGrid") > 0 && land.indexOf("props.onLogin") > 0);
  var sec = read("src/screens/home/HomeLandingSections.jsx");
  assert.ok(sec.indexOf('data-testid="landing-features"') > 0);
  ["Smart Scanners", "Options Intelligence", "Paper Trading", "Trading Journal", "Smart Alerts", "Tools Hub"].forEach(function(f){ assert.ok(sec.indexOf('"' + f + '"') > 0, f); });
  ["<TickerBar", "<IndexStrip", "<MarketNewsTicker", "<HomeDailyBanner"].forEach(function(s){ assert.ok(land.indexOf(s) < 0, "no market data before login: " + s); });
});

test("phone headers: the market status is a dot next to the logo, the ticker bar is the index strip", function(){
  var bar = read("src/components/TickerBar.jsx");
  assert.ok(bar.indexOf("<MarketStatusDot") < 0 && bar.indexOf("<IndexStrip") > 0);
  // Dec 25 (his ask): phone Home = HomeHub (its own NIFTY / BANKNIFTY ticker); the app shell draws the header.
  var mob = read("src/screens/home/EquityHomeMobile.jsx");
  assert.ok(mob.indexOf("<HomeHub") > 0 && mob.indexOf("<TickerBar") < 0);
  assert.ok(read("src/screens/home/HomeHub.jsx").indexOf("<HomeTicker") > 0);
  var gh = read("src/components/GlobalHeader.jsx");
  assert.ok(gh.indexOf("<BrandLogo") < gh.indexOf("<MarketStatusDot"), "laptop: dot sits right after the logo");
  var top = read("src/components/TopBar.jsx");
  assert.ok(top.indexOf("<TickerBar") > 0 && top.indexOf("<MarketStatusDot") < 0);
});

test("Options subtitle has no offline or educational-only wording", function(){
  ["en", "hi", "kn", "ta", "te"].forEach(function(l){
    var s = read("src/i18n/lang/" + l + ".js");
    assert.ok(!/Fully offline|Educational only/i.test(s.split("\n").filter(function(x){ return x.indexOf("opt.sub") >= 0; }).join("\n")), l);
  });
  assert.ok(read("src/screens/OptionsIntelPro.jsx").indexOf('t("opt.disclaimer")') < 0, "no disclaimer box on Options");
});

test("repo rules on new and changed files", function(){
  ["src/state/authGate.js", "src/components/TickerBar.jsx", "src/components/TopBar.jsx", "src/screens/home/EquityHomeMobile.jsx", "src/screens/home/HomeLanding.jsx", "src/screens/home/homeLandingLang.js"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf(String.fromCharCode(96)) < 0, f + " backtick");
    assert.ok(s.indexOf("===") < 0, f + " triple equals");
    assert.ok(/^[\x00-\x7F]*$/.test(s), f + " ASCII only");
  });
});
