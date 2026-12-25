// One screen on app open (Dec 24, his ask): no splash; signed in -> Home,
// signed out -> the one landing page with his 5 lines and 2 buttons.
// Run: node --test tests/one-open-screen.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

function read(rel){ return fs.readFileSync(new URL("../" + rel, import.meta.url), "utf8"); }
function exists(rel){ return fs.existsSync(new URL("../" + rel, import.meta.url)); }

test("no splash screen: the file and its timer are gone", function(){
  assert.equal(exists("src/screens/SplashScreen.jsx"), false);
  var app = read("src/App.jsx");
  assert.ok(app.indexOf("SplashScreen") < 0 && app.indexOf("setSplash") < 0);
});

test("signed out opens the landing page full page, signed in opens Home", function(){
  var app = read("src/App.jsx");
  var gate = app.indexOf("if(!user){");
  assert.ok(gate > 0, "signed-out gate");
  assert.ok(app.indexOf("<HomeLanding", gate) > gate, "landing drawn by the app shell");
  assert.ok(gate < app.indexOf("var appColumn"), "landing returns before the header and Home");
  assert.ok(app.indexOf("onStart={openSignup}") > 0);
  assert.ok(app.indexOf('setLoginMode("register")') > 0);
  assert.ok(app.indexOf("useState(\"home\")") > 0, "signed in starts on Home");
});

test("landing first screen: blue B + BREAKOUT PRO, his 4 lines, Start Free, Login", function(){
  var land = read("src/screens/home/HomeLanding.jsx");
  // Dec 25 (his ask): English only.
  ["Live market data in one app.", "Breakout scanners, options data, smart alerts.",
   "Practise with paper trading, learn with a journal.", "No tips. No noise. Only real data.",
   '"Start Free"', "<BrandMark", "<BrandWordmark", "BRAND.logoBlue"].forEach(function(s){ assert.ok(land.indexOf(s) > 0, s); });
  assert.ok(land.indexOf("<BrandLogo") < 0 && land.indexOf("Header") < 0, "logo shown once, no header");
  var hero = land.indexOf('data-testid="landing-hero"'), below = land.indexOf('data-testid="landing-below"');
  assert.ok(hero > 0 && below > hero && land.indexOf("<LandingFeatureGrid") > below, "feature cards only below the first screen");
  assert.ok(land.indexOf('minHeight:"100vh"', hero) > hero, "first screen fills the window");
});

test("removed phrases do not show on open", function(){
  ["src/screens/home/HomeLanding.jsx", "src/screens/home/homeLandingLang.js", "src/screens/home/HomeLandingSections.jsx", "src/screens/LoginScreen.jsx"].forEach(function(f){
    var s = read(f).split("\n").filter(function(l){ return l.trim().indexOf("//") != 0; }).join("\n");
    ["serious traders", "Trade smarter", "Powerful features", "Everything a", "BRAND.tagline"].forEach(function(w){ assert.ok(s.indexOf(w) < 0, f + ": " + w); });
  });
});

test("changed files follow the repo rules", function(){
  ["src/screens/home/HomeLanding.jsx", "src/screens/home/HomeLandingSections.jsx", "src/screens/home/homeLandingLang.js", "src/screens/LoginScreen.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf(String.fromCharCode(96)) < 0, f + " backtick");
    assert.ok(s.indexOf("===") < 0 && s.indexOf("!==") < 0, f + " triple equals");
  });
  ["src/screens/home/HomeLanding.jsx", "src/screens/LoginScreen.jsx"].forEach(function(f){ assert.ok(/^[\x00-\x7F]*$/.test(read(f)), f + " ASCII"); });
});
