import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

test("PC Home cards open their own pages (desktop only)", function(){
  var top = read("src/components/TopSecurities.jsx");
  assert.ok(top.indexOf("var cmp = !!props.compact && home;") > 0 && top.indexOf("bp_open_index") > 0);
  assert.ok(read("src/screens/home/ProHomeTerminal.jsx").indexOf("compact={props.variant != \"tablet\"}") > 0, "laptop and desktop only");
  assert.ok(read("src/screens/home/EquityHomeMobile.jsx").indexOf("compact=") < 0, "phone unchanged");
  var app = read("src/App.jsx");
  ["indexpage", "vixpage", "giftpage", "expirypage", "resultspage"].forEach(function(t){
    assert.ok(app.indexOf("tab==\"" + t + "\"") > 0 && app.indexOf("\"" + t + "\"]") + app.indexOf("\"" + t + "\",") > -2, t + " routed and known");
  });
  assert.ok(app.indexOf("window.addEventListener(\"bp_open_index\"") > 0);
  var row = read("src/screens/home/HomeRangeMoodRow.jsx");
  assert.ok(row.indexOf("go={props.wide ? wideGo.range : go}") > 0 && row.indexOf("props.setTab(\"marketmood\")") > 0 && row.indexOf("props.setTab(\"breakoutscan\")") > 0);
  var rows = read("src/screens/home/HomeTopRows.jsx");
  assert.ok(rows.indexOf("go(\"expirypage\")") > 0 && rows.indexOf("go(\"resultspage\")") > 0);
  assert.ok(read("src/screens/home/HomeLatestNews.jsx").indexOf("openStory(n.link)") > 0, "a news row opens that story");
});

test("PC Home is compact; phone styles are kept", function(){
  assert.ok(read("src/screens/home/HomeWhyMoving.jsx").indexOf("compact={wide}") > 0);
  assert.ok(read("src/screens/home/HomeRangeMoodRow.jsx").indexOf("padding:wide ? \"8px 12px\" : \"9px 9px\"") > 0);
  ["src/screens/home/HomeDetailPages.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s) && s.indexOf("`") < 0 && !/[!=]==/.test(s), f + " rules");
  });
});
