import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { candleFacts, momentumRow, rankMomentum, newsFor, MIN_LISTED } from "../api/_lib/momentumScore.js";
import { MOMENTUM_MID, MOMENTUM_SMALL, NEWS_KEYS, newsKeysFor, headlineNames } from "../api/_lib/momentumUniverse.js";
import { listedRows, partsText, sessionLabel, scoreBand } from "../src/screens/momentum/momentumModel.js";

// Dec 21 (his ask): Today's Momentum Stocks - large / mid / small cap,
// ranked by highs, volume, candle breakouts, trend and news, subscribers only.

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

// 260 flat sessions around 100, then a chosen last few.
function base(n){
  var out = [];
  for(var i=0;i<n;i++){
    var d = new Date(Date.UTC(2025, 11, 1) + i*86400000).toISOString().slice(0, 10);
    out.push({ date:d, open:100, high:101, low:99, close:100 + (i % 2 ? 0.2 : -0.2), volume:1000 });
  }
  return out;
}

test("candleFacts finds the up-side daily candle breakouts", function(){
  var c = base(10);
  c[9] = { date:"x", open:100.5, high:100.6, low:99.8, close:99.9, volume:1000 };   // small red, inside c[8]
  c.push({ date:"y", open:99.8, high:104, low:99.7, close:103.8, volume:5000 });     // engulfs, breaks
  var f = candleFacts(c, 2).map(function(x){ return x.k; });
  ["pdh", "engulf", "inside", "nr7", "wide", "strong"].forEach(function(k){ assert.ok(f.indexOf(k) >= 0, k + " in " + f.join(",")); });
  assert.deepEqual(candleFacts(base(2), 2), []);
});

test("momentumRow: 52-week high, volume, candles, trend and news add up, capped at 100", function(){
  var c = base(260);
  c.push({ date:"2026-12-19", open:100, high:110, low:99.9, close:109.5, volume:4000 });
  var mv = { ltp:109.5, chgPct:9.5, chg5d:9, ema20:101, ema50:100.5, rsi14:68, atr14:2 };
  var r = momentumRow("TEST", "large", c, mv, { count:2, title:"Test Ltd shares jump", source:"ET" });
  assert.equal(r.parts.highs, 30);
  assert.equal(r.parts.volume, 20);
  assert.equal(r.parts.candles, 18); // pdh 8 + wide 5 + strong 5
  assert.equal(r.parts.trend, 15);
  assert.equal(r.parts.news, 10);
  assert.equal(r.score, 93);
  assert.ok(r.score <= 100);
  assert.equal(r.date, "2026-12-19");
  assert.equal(r.news.count, 2);
  // a down day gets no volume points even with big volume
  var down = momentumRow("TEST", "large", c, Object.assign({}, mv, { chgPct:-1 }), null);
  assert.equal(down.parts.volume, 0);
  assert.equal(down.news, null);
  assert.equal(momentumRow("TEST", "large", base(10), mv, null), null);
});

test("rankMomentum puts the highest score first and numbers the ranks", function(){
  var r = rankMomentum([{ sym:"A", score:40, chgPct:1 }, { sym:"B", score:72, chgPct:0.5 }, { sym:"C", score:40, chgPct:3 }, null]);
  assert.deepEqual(r.map(function(x){ return x.sym; }), ["B", "C", "A"]);
  assert.deepEqual(r.map(function(x){ return x.rank; }), [1, 2, 3]);
});

test("headline matching uses whole company names, not loose words", function(){
  assert.ok(headlineNames("Infosys shares rise after deal win.", newsKeysFor("INFY")));
  assert.ok(headlineNames("L&T bags order worth Rs 5,000 crore", newsKeysFor("LT")));
  assert.ok(!headlineNames("Power sector stocks gain", newsKeysFor("POWERGRID")));
  assert.ok(!headlineNames("Tata group news", newsKeysFor("TCS")));
  var n = newsFor([{ title:"Dixon Technologies hits record high", source:"Mint" }, { title:"Nifty ends flat" }], newsKeysFor("DIXON"), headlineNames);
  assert.equal(n.count, 1); assert.equal(n.source, "Mint");
  assert.equal(newsFor([], ["x"], headlineNames), null);
});

test("cap lists: mid and small names are unique, none repeat NIFTY 50, every one has news words", function(){
  var src = read("api/scanner-data.js");
  var large = src.match(/var WATCHLIST = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g).map(function(s){ return s.slice(1, -1); });
  var all = large.concat(MOMENTUM_MID, MOMENTUM_SMALL);
  assert.equal(new Set(all).size, all.length, "no symbol in two groups");
  assert.ok(MOMENTUM_MID.length >= 30 && MOMENTUM_SMALL.length >= 30);
  all.forEach(function(s){ assert.ok(NEWS_KEYS[s] && NEWS_KEYS[s].length, s + " has news words"); });
});

test("screen helpers: today's list, parts text, session label", function(){
  var rows = [{ sym:"A", score:62 }, { sym:"B", score:31 }, { sym:"C", score:12 }];
  assert.equal(listedRows(rows, MIN_LISTED, false).length, 2);
  assert.equal(listedRows(rows, MIN_LISTED, true).length, 3);
  assert.equal(partsText({ highs:20, volume:0, candles:13, trend:12, news:6 }), "Highs 20 | Candles 13 | Trend 12 | News 6");
  assert.equal(sessionLabel("2026-12-19"), "19 Dec 2026");
  assert.equal(sessionLabel(null), null);
  assert.equal(scoreBand(75), "high"); assert.equal(scoreBand(40), "mid"); assert.equal(scoreBand(5), "low");
});

test("wording is data only (no buy / sell / Bullish / Bearish / signal words)", function(){
  var rx = /\b(buy|sell|bullish|bearish|signal|target|stop ?loss|recommend|tip)\b/i;
  ["api/_lib/momentumScore.js", "src/screens/MomentumScreen.jsx", "src/screens/momentum/momentumModel.js"].forEach(function(f){
    var text = read(f).split("\n").filter(function(l){ return !/^\s*\/\//.test(l); }).join("\n");
    assert.ok(!rx.test(text), f + " has advice wording: " + (text.match(rx) || [])[0]);
  });
});

test("subscribers only, own screen, reachable from the menus (not a new Home box)", function(){
  var scr = read("src/screens/MomentumScreen.jsx");
  assert.ok(scr.indexOf("if(!prem)") > 0 && scr.indexOf("momentum-locked") > 0 && scr.indexOf("go(\"sub\")") > 0);
  var app = read("src/App.jsx");
  assert.ok(app.indexOf("tab==\"momentum\"  ? <MomentumScreen isPrem={isPrem || isAdmin}") > 0);
  assert.ok(app.indexOf("\"swing\",\"momentum\"") > 0, "momentum is a known tab");
  // Dec 23 audit: More keeps 5 tools; Momentum is listed in Settings & Subscription > All tools.
  assert.ok(app.indexOf("{id:\"momentum\",   label:\"Today's Momentum Stocks\"") > 0);
  assert.ok(read("src/state/liveFeeds.js").indexOf("/api/scanner-data?universe=momentum") > 0);
  assert.ok(read("src/screens/Home.jsx").indexOf("MomentumScreen") < 0);
});

test("API ?universe=momentum returns three ranked groups from real candles only", async function(){
  var realFetch = globalThis.fetch;
  var day = 86400;
  globalThis.fetch = async function(url){
    url = String(url);
    if(url.indexOf("finance.yahoo.com") >= 0){
      var sym = decodeURIComponent(url.split("/chart/")[1].split("?")[0]);
      if(sym == "SUZLON.NS") return { ok:false, json:async function(){ return {}; } };
      var n = 260, ts = [], o = [], h = [], l = [], cl = [], v = [];
      var start = Math.floor(Date.UTC(2025, 11, 1) / 1000);
      var big = sym == "DIXON.NS" || sym == "CDSL.NS" || sym == "TCS.NS";
      for(var i=0;i<n;i++){
        ts.push(start + i*day); o.push(100); h.push(101); l.push(99); cl.push(100); v.push(1000);
      }
      if(big){ o[n-1] = 100; h[n-1] = 112; l[n-1] = 99.8; cl[n-1] = 111; v[n-1] = 5000; }
      return { ok:true, json:async function(){ return { chart:{ result:[{ timestamp:ts, indicators:{ quote:[{ open:o, high:h, low:l, close:cl, volume:v }] } }] } }; } };
    }
    var xml = "<rss><channel><item><title>Dixon Technologies shares hit record high</title><link>https://example.com/markets/stocks/a</link></item>" +
      "<item><title>Stocks to buy today: top picks</title><link>https://example.com/markets/stocks/b</link></item></channel></rss>";
    return { ok:true, text:async function(){ return xml; } };
  };
  try{
    var mod = await import("../api/scanner-data.js");
    var res = await mod.default(new Request("https://x.test/api/scanner-data?universe=momentum"));
    var j = await res.json();
    assert.equal(j.ok, true);
    assert.equal(j.universe.large, 50);
    assert.equal(j.scanned.mid, MOMENTUM_MID.length - 1, "SUZLON had no candles and is left out");
    assert.equal(j.groups.mid[0].sym, "DIXON");
    assert.equal(j.groups.mid[0].rank, 1);
    assert.equal(j.groups.mid[0].news.count, 1, "the tip headline is dropped");
    assert.ok(j.groups.mid[0].news.count < 2);
    assert.equal(j.groups.small[0].sym, "CDSL");
    assert.equal(j.groups.large[0].sym, "TCS");
    assert.ok(j.groups.large[0].score >= MIN_LISTED);
    assert.ok(j.groups.large[1].score < MIN_LISTED);
    assert.ok(res.headers.get("Cache-Control").indexOf("s-maxage=120") >= 0);
  }finally{ globalThis.fetch = realFetch; }
});
