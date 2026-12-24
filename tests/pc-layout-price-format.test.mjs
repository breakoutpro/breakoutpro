import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { priceChangeText, changeText } from "../src/market/priceFormat.js";
import { niftyRange, pickLevels, swingPoints } from "../src/screens/home/homeRangeMoodModel.js";
import { securityItems as topSecurityItems } from "../src/state/marketTickerModel.js";
import { createQuoteStore, CACHE_KEY } from "../src/market/marketClient.js";

// Dec 24 (his ask): one price format everywhere, PC wasted space, Range support near NIFTY, Watchlist
// cached prices first.
function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

// NIFTY daily candles from /api/market-mood-data, Dec 24 2026 10:45 AM IST (live 25,328.25).
var NIFTY = [{"t":1790567100000,"h":23080.25,"l":22762.2,"c":22780.25},{"t":1790653500000,"h":22753.25,"l":22569.65,"c":22716.2},{"t":1790739900000,"h":22809.35,"l":22595.2,"c":22620.45},{"t":1790826300000,"h":22610.6,"l":22217.3,"c":22421.95},{"t":1791171900000,"h":22621.8,"l":22397.1,"c":22555.75},{"t":1791258300000,"h":22776.1,"l":22561.6,"c":22776.1},{"t":1791344700000,"h":22717.65,"l":22546.3,"c":22603.05},{"t":1791431100000,"h":22599.05,"l":22179.9,"c":22231.8},{"t":1791517500000,"h":22580.75,"l":22294.75,"c":22520.45},{"t":1791776700000,"h":22651.1,"l":22304.45,"c":22363.35},{"t":1791863100000,"h":22721.95,"l":22288.45,"c":22721.95},{"t":1791949500000,"h":22757.95,"l":22558.95,"c":22622.7},{"t":1792035900000,"h":23056.4,"l":22637.4,"c":22997.35},{"t":1792122300000,"h":23149.85,"l":22913.8,"c":23146.15},{"t":1792381500000,"h":23175.25,"l":22845,"c":22888.95},{"t":1792554300000,"h":23120.9,"l":22649.9,"c":22811.35},{"t":1792640700000,"h":22785,"l":22554.85,"c":22687.65},{"t":1792727100000,"h":22787.25,"l":22372,"c":22600},{"t":1792986300000,"h":22753.2,"l":22387.35,"c":22753.2},{"t":1793072700000,"h":22829.75,"l":22636.85,"c":22749.75},{"t":1793159100000,"h":22778.05,"l":22497.7,"c":22698.85},{"t":1793245500000,"h":22961.95,"l":22656.75,"c":22936.75},{"t":1793331900000,"h":23118.1,"l":22905.1,"c":23053.1},{"t":1793591100000,"h":23440.8,"l":23207.05,"c":23440.8},{"t":1793677500000,"h":23810.85,"l":23482.8,"c":23810.85},{"t":1793763900000,"h":23960.6,"l":23696.15,"c":23960.6},{"t":1793850300000,"h":24579.9,"l":24296.3,"c":24536.6},{"t":1793936700000,"h":25030.35,"l":24388.05,"c":25030.35},{"t":1794195900000,"h":25084.05,"l":24838.75,"c":25044.65},{"t":1794368700000,"h":25424.35,"l":25095.35,"c":25255.05},{"t":1794455100000,"h":25384.8,"l":25142.95,"c":25299.35},{"t":1794541500000,"h":25246.35,"l":25054.4,"c":25144.3},{"t":1794800700000,"h":25337.6,"l":25172.1,"c":25291.1},{"t":1794887100000,"h":25501.35,"l":25267.3,"c":25387.4},{"t":1794973500000,"h":25390.8,"l":25141.8,"c":25227.95},{"t":1795059900000,"h":25514.3,"l":25104.8,"c":25514.3},{"t":1795146300000,"h":25808.8,"l":25345.2,"c":25800.6},{"t":1795405500000,"h":25992.6,"l":25343.85,"c":25349.65},{"t":1795578300000,"h":25951.65,"l":25619,"c":25819.25},{"t":1795664700000,"h":25974.95,"l":25733.5,"c":25884.5},{"t":1795751100000,"h":25909.15,"l":25565.9,"c":25607.2},{"t":1796010300000,"h":26150.55,"l":25729.65,"c":26150.55},{"t":1796096700000,"h":26077.15,"l":25864.35,"c":25893.25},{"t":1796183100000,"h":25813.85,"l":25536.8,"c":25670},{"t":1796269500000,"h":25820,"l":25480.75,"c":25648.5},{"t":1796355900000,"h":25802.65,"l":25457.15,"c":25698.9},{"t":1796615100000,"h":25921.2,"l":25677,"c":25921.2},{"t":1796701500000,"h":26142.05,"l":25873.95,"c":25935.35},{"t":1796787900000,"h":26041.85,"l":25840.2,"c":25963.35},{"t":1796874300000,"h":26008.25,"l":25704.4,"c":25719.45},{"t":1796960700000,"h":25953.9,"l":25549.9,"c":25921.8},{"t":1797219900000,"h":26046.4,"l":25798.1,"c":25931.5},{"t":1797306300000,"h":26050.2,"l":25815.25,"c":25900.6},{"t":1797392700000,"h":25880.4,"l":25637,"c":25666.7},{"t":1797479100000,"h":25679.65,"l":25455.9,"c":25660.25},{"t":1797565500000,"h":25819.6,"l":25543.3,"c":25728.55},{"t":1797824700000,"h":25761.15,"l":25532.85,"c":25562.55},{"t":1797911100000,"h":25609.55,"l":25247.85,"c":25465.2},{"t":1797997500000,"h":25526,"l":25312.4,"c":25526},{"t":1798083900000,"h":25496.25,"l":25314.6,"c":25327.7}];

test("price format: 25,331.80 \u25BC -194.20 (-0.76%)", function(){
  assert.equal(priceChangeText(25331.8, -194.2, -0.76), "25,331.80 \u25BC -194.20 (-0.76%)");
  assert.equal(changeText(19, 0.07), "\u25B2 +19.00 (+0.07%)");
  assert.equal(changeText(null, -0.76, 25331.8), "\u25BC -194.00 (-0.76%)", "points from price and % when the feed sent none");
  assert.equal(changeText(null, null), "");
  assert.equal(changeText(0, 0), "0.00 (0.00%)");
});

test("range support stays near NIFTY: 22,276 (12% away) is not used at 25,328 (Dec 24 live case)", function(){
  var r = niftyRange({ indices:{ NIFTY:{ ltp:25328.25 } }, directionHistory:{ NIFTY:{ candles:NIFTY } } });
  assert.equal(Math.round(r.res), 25424);
  assert.equal(Math.round(r.sup), 25248, "nearest swing low");
  assert.equal(r.supKind, "swing");
  assert.ok(r.supPts < 200);
  assert.ok(r.pos > 30 && r.pos < 60, "dot between support and resistance, not at the end");
});

test("pickLevels: a tested level more than 2.5% away gives way to the nearest swing low", function(){
  var lv = pickLevels([{ level:22275.95 }, { level:25424.35 }], 25328, 26150, 22180, { highs:[25500], lows:[25247.85, 24000] });
  assert.equal(lv.sup, 25247.85); assert.equal(lv.supKind, "swing");
  assert.equal(lv.res, 25424.35); assert.equal(lv.resKind, "level");
  var sw = swingPoints(NIFTY, 2);
  assert.ok(sw.lows.indexOf(25247.85) >= 0);
});

test("Top Securities: 6 cards on PC (VIX and USD/INR added), GIFT with no feed is hidden", function(){
  var now = Date.UTC(2026, 11, 24, 5, 15);
  var fr = { sourceTimestamp:now - 1000, status:"LIVE" };
  var data = { session:"OPEN", indices:{
    NIFTY:{ ltp:25328.25, prevClose:25526, chgPct:-0.77, freshness:fr }, SENSEX:{ ltp:82354.14, prevClose:82965.33, chgPct:-0.74, freshness:fr },
    BANKNIFTY:{ ltp:62918.6, prevClose:62990.5, chgPct:-0.11, freshness:fr }, VIX:{ ltp:13.33, prevClose:13.07, chgPct:1.99, freshness:fr } },
    macro:{ usdinr:{ ltp:85.6123, chg:0.0412, chgPct:0.05, ts:now - 60000, freshness:"LIVE" } } };
  var wide = topSecurityItems(data, { now:now, wide:true, gift:null }).map(function(x){ return x.key; });
  assert.deepEqual(wide, ["NIFTY", "SENSEX", "BANKNIFTY", "VIX", "USDINR"]);
  var withGift = topSecurityItems(data, { now:now, wide:true, gift:{ ltp:25350, chg:-180, chgPct:-0.7, asOf:now - 30000 } });
  assert.equal(withGift.length, 6);
  var phone = topSecurityItems(data, { now:now, gift:null }).map(function(x){ return x.key; });
  assert.deepEqual(phone, ["NIFTY", "SENSEX", "BANKNIFTY"], "phone keeps its own cards");
  var src = read("src/components/TopSecurities.jsx");
  assert.ok(src.indexOf("minmax(0, 1fr))") > 0, "PC cards share the full width");
});

test("quote store opens with the cached price, then the live answer replaces it", function(){
  var mem = {};
  var storage = { getItem:function(k){ return mem[k] || null; }, setItem:function(k, v){ mem[k] = v; } };
  var now = Date.UTC(2026, 11, 24, 5, 15);
  mem[CACHE_KEY] = JSON.stringify({ at:now - 3600000, quotes:{ TCS:{ symbol:"TCS", price:2500, change:-33, changePct:-1.3, asOf:now - 3600000 } } });
  var st = createQuoteStore({ storage:storage, now:function(){ return now; }, fetchImpl:function(){ return Promise.resolve({ json:function(){ return { ok:true, data:{ quotes:{ TCS:{ symbol:"TCS", price:2510, change:-23, changePct:-0.9, asOf:now } } } }; } }); } });
  assert.equal(st.read(["TCS"]).TCS.price, 2500, "cached price at once");
  st.subscribe(["TCS"]);
  return st.refresh({ force:true }).then(function(){
    assert.equal(st.read(["TCS"]).TCS.price, 2510);
    assert.equal(JSON.parse(mem[CACHE_KEY]).quotes.TCS.price, 2510, "cache updated");
  });
});

test("Watchlist: no delay note line, opens without the lazy loader, 56px rows on PC", function(){
  var w = read("src/screens/Watchlist.jsx");
  assert.ok(w.indexOf("md.delay_note") < 0);
  assert.ok(w.indexOf("height:56") > 0);
  var app = read("src/App.jsx");
  assert.ok(app.indexOf('import WatchlistScreen from "./screens/Watchlist"') > 0);
  assert.ok(app.indexOf('lazyR(function(){ return import("./screens/Watchlist")') < 0);
});

test("no-data sections are hidden, not labelled Data unavailable (Markets, FII/DII)", function(){
  assert.ok(read("src/screens/MarketsTop.jsx").indexOf('"Data unavailable"') < 0);
  assert.ok(read("src/components/FiiDiiCard.jsx").indexOf("Data unavailable") < 0);
});
