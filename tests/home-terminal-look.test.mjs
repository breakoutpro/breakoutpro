// Home terminal look (Dec 17): pro terminal on open, compact, full width.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function read(f){ return readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

test("Home opens straight onto the terminal: no welcome popup, no alert banner", function(){
  var app = read("src/App.jsx");
  assert.ok(/\[showTutorial,setShowTutorial\]\s*=\s*useState\(false\)/.test(app));
  assert.ok(app.indexOf("Enable Alert Notifications") < 0);
});

test("Home fills the full width: no centred cap on the laptop / desktop body", function(){
  var t = read("src/screens/home/ProHomeTerminal.jsx");
  assert.ok(t.indexOf("maxWidth:1480") < 0);
  assert.ok(read("src/App.jsx").indexOf("var shellPad = tab==\"home\" ? 8") >= 0);
});

test("every Home panel has a terminal header with an amber function code", function(){
  var ui = read("src/screens/home/HomeUi.jsx");
  ["export var MONO", "export function FnTag", "export function amber", "export function HubCard"].forEach(function(n){ assert.ok(ui.indexOf(n) >= 0, n); });
  assert.ok(read("src/screens/home/HomeBreakoutRadar.jsx").indexOf("code=\"RDR\"") >= 0);
  assert.ok(read("src/screens/home/HomeOptionsPulse.jsx").indexOf("code=\"OPT\"") >= 0);
  assert.ok(read("src/screens/home/HomeVoiceCopilot.jsx").indexOf("code=\"BOT\"") >= 0);
  assert.ok(read("src/screens/home/HomeTraderDesk.jsx").indexOf("<FnTag code=\"DSK\"/>") >= 0);
});

test("command bar: IST clock, prompt search with / shortcut, 4 stat cells", function(){
  var h = read("src/screens/home/HomeIntelHeader.jsx");
  assert.ok(h.indexOf("timeZone:\"Asia/Kolkata\"") >= 0);
  assert.ok(h.indexOf("e.key != \"/\"") >= 0 && h.indexOf("inputRef.current.focus()") >= 0);
  assert.ok(h.indexOf("repeat(4, minmax(0, 1fr))") >= 0);
});

test("radar is dense rows with column heads; desk sits beside the 6 keys on laptop", function(){
  var r = read("src/screens/home/HomeBreakoutRadar.jsx");
  ["SYMBOL", "LTP", "CHG%", "SIGNAL"].forEach(function(h){ assert.ok(r.indexOf(">" + h + "<") >= 0, h); });
  var hub = read("src/screens/home/HomeHub.jsx");
  assert.ok(hub.indexOf("data-testid=\"home-dock\"") >= 0);
  var q = read("src/screens/home/HomeQuickTiles.jsx");
  ["SCR", "OPL", "FLW", "NWS", "CHT", "ACD"].forEach(function(k){ assert.ok(q.indexOf("code:\"" + k + "\"") >= 0, k); });
});

test("changed Home files follow the repo rules", function(){
  ["src/screens/home/HomeUi.jsx", "src/screens/home/HomeIntelHeader.jsx", "src/screens/home/HomeBreakoutRadar.jsx",
   "src/screens/home/HomeOptionsPulse.jsx", "src/screens/home/HomeVoiceCopilot.jsx", "src/screens/home/HomeTraderDesk.jsx",
   "src/screens/home/HomeQuickTiles.jsx", "src/screens/home/HomeHub.jsx", "src/screens/home/ProHomeTerminal.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("\u0060") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
    assert.ok(!/Math\.random|Buy now|Sell now|Place order/i.test(s), f);
  });
});
