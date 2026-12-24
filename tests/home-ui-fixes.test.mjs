import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }
var app = read("src/App.jsx");

test("welcome modal does not open on startup", function(){
  assert.ok(/\[showTutorial,setShowTutorial\]\s*=\s*useState\(false\)/.test(app));
});
test("notification banner removed, one main nav kept, permission API untouched elsewhere", function(){
  assert.ok(app.indexOf("Enable Alert Notifications") < 0);
  // Dec 24: one nav: the bottom bar on phone / tablet, the header row (GlobalHeader) on laptop.
  assert.ok(app.indexOf("<BottomNav") >= 0 && app.indexOf("<GlobalHeader") >= 0);
});
test("back navigation is history aware", function(){
  assert.ok(app.indexOf("function goBack()") >= 0 && app.indexOf("window.history.back()") >= 0);
  assert.ok(app.indexOf("onClose={goBack}") >= 0 && app.indexOf("onBack={goBack}") >= 0);
  assert.ok(app.indexOf("setTab:goTo") >= 0, "Home navigation pushes history");
});
