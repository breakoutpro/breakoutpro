import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calcRisk, calcTarget, calcMessage } from "../src/screens/riskTargetMath.js";

// Intelligence-first Home. Mocked inputs only; no real API is called here.
function read(f){ return fs.readFileSync(f, "utf8"); }

test("calculator lives in Tools with its calculations and validation intact", function(){
  var t = read("src/screens/InlineScreens.jsx");
  assert.ok(t.indexOf("<RiskTargetCalc") >= 0 && t.indexOf('["rt","Risk & Target"]') >= 0);
  var app = read("src/App.jsx");
  assert.ok(app.indexOf('tab=="tools"') >= 0 && app.indexOf('tab=="movers"') >= 0);
  assert.equal(calcRisk("100", "95", "10"), 50);
  assert.equal(calcTarget("100", "95", "long"), 110);
  assert.equal(calcTarget("100", "105", "short"), 90);
  assert.equal(calcTarget("100", "105", "long"), null);
  assert.equal(calcMessage("100", "105", "10", "long"), "For Long, SL must be below Entry");
  assert.equal(calcMessage("100", "100", "10", "long"), "Entry and SL must differ");
  assert.equal(calcMessage("", "95", "10", "long"), "");
});

test("new files are ASCII, no backtick, no triple-equals", function(){
  ["src/screens/RiskTargetCalc.jsx", "src/screens/riskTargetMath.js"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii"); assert.ok(s.indexOf("`") < 0, f); assert.ok(s.indexOf("===") < 0, f);
  });
});

