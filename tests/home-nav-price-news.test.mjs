// Dec 24: single bottom nav, single live price source, personalized Home news.
import test from "node:test";
import assert from "node:assert/strict";
import { priceStamp, mergeLive, closeSessionDay, dayLabel, isoDayLabel } from "../src/market/priceStamp.js";
import { homeNewsGroups, watchStocks, watchSymOf } from "../src/screens/home/homeNewsModel.js";

// 2026-12-24 07:47 IST (Thursday, before the open) = 02:17 UTC
var PRE_OPEN = Date.UTC(2026, 11, 24, 2, 17);
// 2026-12-23 10:12 IST (Wednesday, market open)
var OPEN = Date.UTC(2026, 11, 23, 4, 42);

test("close stamp before the open names the previous session, not today", function(){
  var q = { price:2500, status:"DELAYED", closed:true, asOf:PRE_OPEN };
  assert.equal(priceStamp(q, PRE_OPEN).text, "Close \u2022 23 Dec");
  assert.equal(dayLabel(closeSessionDay(PRE_OPEN)), "23 Dec");
});

test("close stamp on a Saturday names Friday", function(){
  var sat = Date.UTC(2026, 11, 19, 6, 0); // Sat 19 Dec 11:30 IST
  assert.equal(dayLabel(closeSessionDay(sat)), "18 Dec");
});

test("live stamp shows the IST time", function(){
  var q = { price:2533.4, status:"LIVE", closed:false, asOf:OPEN };
  var s = priceStamp(q, OPEN);
  assert.equal(s.text, "Live \u2022 10:12");
  assert.equal(s.live, true);
});

test("no price -> no stamp", function(){
  assert.equal(priceStamp(null).text, "");
  assert.equal(priceStamp({ price:null, status:"UNAVAILABLE" }).text, "");
});

test("mergeLive puts the live quote over the scanner's day-old close", function(){
  var rows = [{ sym:"TCS", ltp:2533, chgPct:0.77, date:"2026-12-22" }, { sym:"XYZ", ltp:100, chgPct:1, date:"2026-12-22" }];
  var quotes = { TCS:{ price:2500, change:-33, changePct:-1.3, status:"DELAYED", closed:true, asOf:PRE_OPEN } };
  var out = mergeLive(rows, quotes, PRE_OPEN);
  assert.equal(out[0].ltp, 2500);
  assert.equal(out[0].chgPct, -1.3);
  assert.equal(out[0].stamp, "Close \u2022 23 Dec");
  assert.equal(out[1].ltp, 100);
  assert.equal(out[1].stamp, "Close \u2022 22 Dec");
  assert.equal(isoDayLabel("2026-12-22"), "22 Dec");
});

function item(title, hoursAgo, extra){
  return Object.assign({ title:title, link:"https://example.com/" + encodeURIComponent(title), pubDateRaw:new Date(PRE_OPEN - hoursAgo * 3600000).toISOString(), sym:null }, extra || {});
}

test("Home news: watchlist first, then NIFTY, then results; no crypto", function(){
  var feed = [
    item("Bitcoin slides ahead of Christmas expiry", 1),
    item("Sensex Today | Nifty 50 live: GIFT Nifty signals a muted start", 1),
    item("TCS Q3 results date announced", 3, { sym:"TCS" }),
    item("ICICI Bank Q3 Results Date: board meeting on Jan 16", 5, { sym:"ICICIBANK" }),
    item("Rooftop solar sector could slow after 2027", 2)
  ];
  var groups = homeNewsGroups(feed, [], ["NIFTY", "TCS"], {}, PRE_OPEN);
  assert.deepEqual(groups.map(function(g){ return g.key; }), ["watch", "index", "results"]);
  assert.equal(groups[0].items[0].sym, "TCS");
  assert.equal(groups[2].items[0].sym, "ICICIBANK");   // TCS already shown under Watchlist
  var titles = [];
  groups.forEach(function(g){ g.items.forEach(function(n){ titles.push(n.title); }); });
  assert.ok(titles.every(function(t){ return t.indexOf("Bitcoin") < 0 && t.indexOf("solar") < 0; }));
});

test("Home news: nothing relevant -> no groups (section hidden)", function(){
  assert.deepEqual(homeNewsGroups([item("Bitcoin rallies", 1), item("Wall Street closes higher", 1)], [], ["RELIANCE"], {}, PRE_OPEN), []);
});

test("Home news: old results headline is not 'today'", function(){
  assert.deepEqual(homeNewsGroups([item("Infosys Q3 results beat estimates", 40)], [], [], {}, PRE_OPEN), []);
});

test("watchlist helpers", function(){
  assert.deepEqual(watchStocks(["NIFTY", "RELIANCE", "HDFCBANK", "BANKNIFTY"]), ["RELIANCE", "HDFCBANK"]);
  assert.equal(watchSymOf({ title:"HDFC Bank shares rise after merger update" }, ["HDFCBANK"], { HDFCBANK:"HDFC Bank Limited" }), "HDFCBANK");
  assert.equal(watchSymOf({ title:"Market wrap" }, ["HDFCBANK"], {}), null);
});
