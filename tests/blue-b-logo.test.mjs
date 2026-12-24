// Dec 24 (his ask): his blue B logo everywhere.
// Run: node --test tests/blue-b-logo.test.mjs
// Rules: no backtick, no triple-equals, ASCII only.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { brandMarkSvg, brandTileSvg, brandMarkWidth, BRAND, MARK_W, MARK_H } from "../src/brand/brandMark.js";

function read(f){ return readFileSync(f, "utf8"); }

test("in the app the B is cut out: transparent, his logo blue, no square", function(){
  var svg = brandMarkSvg(26);
  assert.equal(BRAND.logoBlue, "#2563EB");
  assert.ok(svg.indexOf("<rect") < 0, "no square behind the B");
  assert.ok(svg.indexOf("linearGradient") < 0);
  assert.ok(svg.indexOf("fill='#2563EB'") > 0, "B in his blue");
  assert.ok(svg.indexOf("fill-opacity='0.85'") > 0 && svg.indexOf("fill-opacity='0.6'") > 0, "two speed dashes");
  assert.ok(svg.indexOf("height='26'") > 0);
  assert.equal(brandMarkWidth(26), Math.round(26 * MARK_W / MARK_H * 10) / 10);
});

test("favicon and app icons use his blue square with the white B", function(){
  var tile = brandTileSvg(512);
  assert.ok(tile.indexOf("#2563EB") > 0 && tile.indexOf("#1D4ED8") > 0);
  assert.ok(tile.indexOf("fill='#FFFFFF'") > 0);
  assert.ok(brandTileSvg(512, { radius:0 }).indexOf("rx='0'") > 0, "maskable / Apple icon is a full square");
  ["public/icons/favicon.svg", "public/icons/app-icon.svg"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf("#2563EB") > 0 && s.indexOf("fill='#FFFFFF' fill-rule='evenodd'") > 0, f);
  });
});

test("header and login: small B with BREAKOUT PRO in the header, big and centred on login", function(){
  var logo = read("src/components/BrandLogo.jsx");
  assert.ok(logo.indexOf("brandMarkWidth(s)") > 0);
  assert.ok(logo.indexOf("color:BRAND.logoBlue}}> Pro") > 0, "PRO in his blue");
  var login = read("src/screens/LoginScreen.jsx");
  assert.ok(login.indexOf("data-testid=\"login-logo\"") > 0 && login.indexOf("justifyContent:\"center\", gap:stacked ? 12 : 16") > 0);
  assert.ok(login.indexOf("<BrandMark size={stacked ? 48 : 76}/>") > 0);
});

test("every feature icon uses his logo blue", async function(){
  var src = read("src/brand/FeatureIcons.jsx");
  var block = src.slice(src.indexOf("export var FEATURE_COLORS"), src.indexOf("};", src.indexOf("export var FEATURE_COLORS")));
  assert.ok(!/#[0-9A-Fa-f]{6}/.test(block), "no other colours in FEATURE_COLORS");
  assert.ok(block.indexOf("LOGO_BLUE") > 0);
});

test("changed files follow the repo rules", function(){
  ["src/brand/brandMark.js", "src/brand/FeatureIcons.jsx", "src/components/BrandLogo.jsx", "src/screens/LoginScreen.jsx",
   "src/screens/SplashScreen.jsx", "src/screens/home/HomeLanding.jsx", "scripts/make-brand-icons.mjs"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("\u0060") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
  });
});
