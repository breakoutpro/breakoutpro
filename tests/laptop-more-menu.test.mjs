import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

test("laptop More menu: TRADE | TOOLS, one row under it, every phone More place included", async function(){
  var src = read("src/components/MainNav.jsx");
  assert.ok(src.indexOf("head:\"TRADE\"") > 0 && src.indexOf("head:\"TOOLS\"") > 0);
  ["optionsintelpro", "fiidii", "news", "portfolio", "heatrotation", "calendar", "calculators", "practice", "scalper", "voice", "theme", "account", "disclaimer", "logout"].forEach(function(id){
    assert.ok(src.indexOf("id:\"" + id + "\"") > 0, id);
  });
  // every place of the phone's More list (MORE_EXTRA + MORE_ITEMS) is in the laptop menu
  var ids = [];
  src.replace(/\{ label:"[^"]+", id:"([a-z]+)", sub:/g, function(all, id){ ids.push(id); return all; });
  assert.ok(ids.length >= 10);
  var menu = src.slice(src.indexOf("export var MORE_COLUMNS"), src.indexOf("var ICON_PATHS"));
  ids.forEach(function(id){ assert.ok(menu.indexOf("id:\"" + id + "\"") > 0, id + " on laptop"); });
  assert.ok(src.indexOf("e.key == \"Escape\"") > 0 && src.indexOf("!boxRef.current.contains(e.target)") > 0, "Esc and outside click close it");
  assert.ok(src.indexOf("whiteSpace:\"nowrap\"") > 0, "names on one line");
  assert.ok(read("src/components/GlobalHeader.jsx").indexOf("onLogout={props.onLogout}") > 0);
  assert.ok(!/[^\x00-\x7F]/.test(src) && src.indexOf("`") < 0 && !/[!=]==/.test(src));
});
