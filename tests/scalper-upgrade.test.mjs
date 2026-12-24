// Scalper Mode upgrade: own list with search, index option premiums, option candle routing,
// option pattern alert text, levels from candles, layout wiring. Candles are FIXTURES.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseOptionKey, nearestExpiry } from "../api/_lib/proCandles.js";
import { nearestExpiry as clientExpiry } from "../src/market/optionExpiry.js";
import { cleanList, addTo, removeFrom, parseOptionText, DEFAULT_LIST } from "../src/state/scalpList.js";
import { isOptionKey, optionKey, symbolLabel } from "../src/market/chartDatafeed.js";
import { signalText } from "../src/alerts/candleBot.js";
import { normalizeSymbol as alertSym } from "../src/alerts/alertRules.js";

function read(p){ return fs.readFileSync(new URL("../" + p, import.meta.url), "utf8"); }

test("option keys: parse, build, label, and they pass the app's symbol rules", function(){
  assert.deepEqual(parseOptionKey("nifty-25600-ce"), { key:"NIFTY-25600-CE", under:"NIFTY", strike:25600, type:"CE", seg:"NSE_FNO" });
  assert.equal(parseOptionKey("SENSEX-85000-PE").seg, "BSE_FNO");
  assert.equal(parseOptionKey("RELIANCE"), null);
  assert.equal(parseOptionKey("NIFTY-25600-XX"), null);
  assert.equal(optionKey("BANKNIFTY", 54000, "pe"), "BANKNIFTY-54000-PE");
  assert.ok(isOptionKey("FINNIFTY-25600-CE") && !isOptionKey("TCS"));
  assert.equal(symbolLabel("NIFTY-25600-CE"), "NIFTY 25600 CE");
  assert.equal(symbolLabel("BANKNIFTY"), "BANK NIFTY");
  assert.equal(alertSym("NIFTY-25600-CE"), "NIFTY-25600-CE", "fits the alert symbol rules");
  assert.equal(alertSym("BANKNIFTY-54000-PE"), "BANKNIFTY-54000-PE");
});

test("typed options in search", function(){
  assert.equal(parseOptionText("nifty 25600 ce"), "NIFTY-25600-CE");
  assert.equal(parseOptionText("BANK NIFTY 54000 put"), "BANKNIFTY-54000-PE");
  assert.equal(parseOptionText("FINNIFTY 25600 CALL"), "FINNIFTY-25600-CE");
  assert.equal(parseOptionText("RELIANCE 1300 CE"), null);
  assert.equal(parseOptionText("NIFTY"), null);
});

test("nearest expiry: on or after today, same on server and app", function(){
  var list = ["2026-12-30", "2026-12-23", "2026-12-16"];
  assert.equal(nearestExpiry(list, "2026-12-19"), "2026-12-23");
  assert.equal(nearestExpiry(list, "2026-12-23"), "2026-12-23");
  assert.equal(nearestExpiry(list, "2027-01-02"), null);
  assert.equal(clientExpiry(list, "2026-12-19"), "2026-12-23");
});

test("scalp list: no fixed stock list, add to front, no duplicates, remove", function(){
  assert.deepEqual(DEFAULT_LIST, ["NIFTY", "BANKNIFTY"]);
  var l = addTo(["NIFTY", "BANKNIFTY"], "hdfcbank");
  assert.deepEqual(l, ["HDFCBANK", "NIFTY", "BANKNIFTY"]);
  l = addTo(l, "NIFTY-25600-CE");
  assert.equal(l[0], "NIFTY-25600-CE");
  assert.deepEqual(addTo(l, "NIFTY"), ["NIFTY", "NIFTY-25600-CE", "HDFCBANK", "BANKNIFTY"]);
  assert.deepEqual(removeFrom(l, "HDFCBANK").indexOf("HDFCBANK"), -1);
  assert.deepEqual(cleanList(["bad sym!", "tcs", "TCS", 5]), ["TCS"]);
  assert.equal(addTo(["A"], "<script>")[0], "A");
});

test("option alert text reads like the trader says it", function(){
  assert.equal(signalText("NIFTY-25600-CE", 5, { id:"bullish_engulfing", label:"Bullish Engulfing" }), "NIFTY 25600 CE 5-minute Bullish Engulfing formed. Filter result, check the chart.");
  assert.equal(signalText("BANKNIFTY", 5, { id:"doji", label:"Doji" }), "BANK NIFTY 5-minute Doji formed. Filter result, check the chart.");
});

test("wiring: option candles routed on the server, option scan in the one alert bot, layout and search in Scalper", function(){
  var m = read("api/market.js");
  assert.match(m, /var opt = parseOptionKey\(q\.symbol\);/);
  assert.match(m, /inst:"OPTIDX"/);
  var bot = read("src/hooks/useMarketBackgroundRun.js");
  assert.match(bot, /if\(OPTION_KEY\.test\(sym\)\) return scanOption/);
  assert.match(bot, /b\.t \+ min \* 60000 <= now/, "only completed option candles are tested");
  var s = read("src/screens/ScalperMode.jsx");
  assert.ok(s.indexOf("QUICK") < 0 && s.indexOf("RELIANCE") < 0 && s.indexOf("\"TCS\"") < 0, "no fixed stock chips");
  assert.match(s, /gridTemplateColumns:"minmax\(0, 1fr\) 340px"/);
  assert.match(s, /<ScalperPicker/); assert.match(s, /<ScalperSide/);
  assert.match(read("src/App.jsx"), /<ScalperMode setTab=\{setTab\} symbol=\{scalpSym\} onSymbol=\{setScalpSym\} isPrem=\{isPrem \|\| isAdmin\} onBack=\{function\(\)\{goBack\("home"\);\}\}\/>/);
});

var FILES = ["src/screens/ScalperMode.jsx", "src/screens/scalper/ScalperPicker.jsx", "src/screens/scalper/ScalperSide.jsx", "src/state/scalpList.js",
  "src/market/useOptionStrikes.js", "src/market/optionExpiry.js", "src/state/scalperLevels.js", "api/_lib/proCandles.js"];
test("source rules and data-only wording", function(){
  FILES.forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("`") < 0 && s.indexOf("===") < 0 && s.indexOf("!==") < 0, f + " syntax rules");
    var ui = s.split("\n").filter(function(l){ return !/^\s*(\/\/|\*)/.test(l); }).join("\n");
    assert.ok(!/\b(Buy now|Sell now|Stop ?loss|Recommend)/i.test(ui) && !/\bTarget\b/.test(ui), f + " advice wording");
  });
});

test("phone Scalper Mode: app chrome hidden, 44px bar, one 38px chart row, indicator sheet, OHLC over the chart", function(){
  var app = read("src/App.jsx");
  // Dec 23: Scalper is one of the full-screen views (FULL_SCREEN in App.jsx).
  assert.match(app, /scalper:\{ own:true \}/, "Scalper is a full-screen view");
  assert.match(app, /\{!isDesktop && !full \? \(/, "header and tab row hidden in full-screen views on phone");
  assert.match(app, /!isDesktop && showMainNav\(user\) && !full \? <BottomNav/, "bottom bar hidden in full-screen views on phone");
  var s = read("src/screens/ScalperMode.jsx");
  assert.match(s, /data-testid="scalper-topbar" style=\{\{ height:44,/);
  assert.match(s, /aria-label="Back"/); assert.match(s, />\+ Add<\/button>/);
  assert.match(s, /compact=\{compact\}/);
  var bar = read("src/components/chart/CompactChartBar.jsx");
  assert.match(bar, /var BAR_H = 38;/);
  ["aria-label=\"Timeframe\"", "aria-label=\"Chart type\"", "Indicators", "Drawing tools", "Reset chart view", "Full screen"].forEach(function(k){ assert.ok(bar.indexOf(k) >= 0, k); });
  assert.match(bar, /Volume Profile/);
  var pc = read("src/components/ProChart.jsx");
  assert.match(pc, /props\.quick && !compact \? <QuickToggles/, "no separate chip row on phone");
  assert.match(pc, /position:"absolute", top:4, left:6, right:66/, "OHLC overlay inside the chart");
  assert.match(pc, /compact && menu \? <IndicatorSheet/);
  [bar, pc, s].forEach(function(f){
    assert.ok(!/[^\x00-\x7F]/.test(f) && f.indexOf("`") < 0 && f.indexOf("===") < 0 && f.indexOf("!==") < 0, "source rules");
  });
});
