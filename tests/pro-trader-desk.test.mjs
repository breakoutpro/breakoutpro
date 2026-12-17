// Pro Trader Desk (Journal + AI Mentor): pure journal stats, mentor answers
// from fixture market data, language packs and app wiring.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SETUPS, TAGS, autoPnl, tradeInput, deskStats, rupees } from "../src/desk/deskModel.js";
import { niftyAnswer, sectorAnswer, rrCheck, rrAnswer, vixAnswer, optionsAnswer, journalAnswer, pivots, zoneKey, trapCheck, QUESTIONS } from "../src/desk/mentorModel.js";
import { deskText, DESK_LANGS } from "../src/desk/deskLang.js";
import { requestDesk, takeDesk } from "../src/desk/deskNav.js";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }
var EN = deskText("en");

function T(setup, pnl, tag){ return { symbol:"X", setup:setup, strategy:setup, pnl:pnl, emotion:tag || null, mistakeTags:tag && tag != "Followed Plan" ? [tag] : [] }; }

test("journal form: P&L from qty or typed, checks required fields", function(){
  assert.deepEqual(SETUPS, ["Breakout", "Scalping", "Reversal"]);
  assert.ok(TAGS.indexOf("FOMO") >= 0 && TAGS.indexOf("Early Exit") >= 0 && TAGS.indexOf("Followed Plan") >= 0);
  assert.equal(autoPnl(100, 110, 50, "Buy"), 500);
  assert.equal(autoPnl(100, 110, 50, "Sell"), -500);
  assert.equal(autoPnl(100, 110, "", "Buy"), null);
  assert.equal(tradeInput({ setup:"Breakout", entry:1, exit:2, qty:1 }).error, "symbol");
  assert.equal(tradeInput({ symbol:"tcs", entry:1, exit:2, qty:1 }).error, "setup");
  assert.equal(tradeInput({ symbol:"tcs", setup:"Breakout", entry:"", exit:2 }).error, "prices");
  assert.equal(tradeInput({ symbol:"tcs", setup:"Breakout", entry:10, exit:12 }).error, "pnl");
  var a = tradeInput({ symbol:"nifty 24500 ce", setup:"Scalping", side:"Buy", entry:"120", exit:"95", qty:"75", tag:"FOMO" });
  assert.ok(a.ok); assert.equal(a.trade.symbol, "NIFTY 24500 CE"); assert.equal(a.trade.pnlManual, -1875);
  assert.deepEqual(a.trade.mistakeTags, ["FOMO"]); assert.equal(a.trade.strategy, "Scalping");
  var b = tradeInput({ symbol:"RELIANCE", setup:"Breakout", entry:"1500", exit:"1520", qty:"", pnl:"1850", tag:"Followed Plan" });
  assert.ok(b.ok); assert.equal(b.trade.pnlManual, 1850); assert.deepEqual(b.trade.mistakeTags, []);
  var z = tradeInput({ symbol:"SBIN", setup:"Reversal", entry:"800", exit:"800", pnl:"0" });
  assert.ok(z.ok); assert.equal(z.trade.pnlManual, 0);
});

test("journal stats: win rate, net P&L, best setup, top mistake from real trades only", function(){
  var empty = deskStats([]);
  assert.equal(empty.total, 0); assert.equal(empty.winRate, null); assert.equal(empty.netPnl, null); assert.equal(empty.bestSetup, null);
  var list = [T("Breakout", 2000, "Followed Plan"), T("Breakout", -500, "FOMO"), T("Scalping", 300, "Followed Plan"),
    T("Scalping", -900, "FOMO"), T("Reversal", -1200, "Early Exit"), T("Breakout", 800), { symbol:"BAD", pnl:NaN }];
  var s = deskStats(list);
  assert.equal(s.total, 6); assert.equal(s.wins, 3); assert.equal(s.winRate, 50);
  assert.equal(s.netPnl, 500);
  assert.equal(s.bestSetup.name, "Breakout"); assert.equal(s.bestSetup.net, 2300); assert.equal(s.bestSetup.winRate, 67);
  assert.equal(s.topMistake.tag, "FOMO"); assert.equal(s.topMistake.count, 2); assert.equal(s.topMistake.net, -1400);
  assert.deepEqual(s.planRate, { trades:2, winRate:100 });
  assert.equal(rupees(-1400, true), "-\u20b91,400"); assert.equal(rupees(2300.5, true), "+\u20b92,300.5");
});

var LEVELS = [{ sym:"NIFTY", prevHigh:24600, prevLow:24300, prevClose:24500, ltp:24500 }];

test("mentor: Nifty read uses CPR, breadth, PCR and flags traps", function(){
  var z = pivots(LEVELS[0]);
  assert.equal(z.pivot, 24466.67);
  assert.equal(zoneKey(z, 24700).k, "posAboveRej");
  assert.equal(zoneKey(z, 24470).k, "posInCpr");
  var bull = niftyAnswer({ idx:{ NIFTY:{ ltp:24700, chgPct:0.8, high:24720, low:24480 } }, levels:LEVELS,
    breadth:{ adv:36, dec:13, unch:1, total:50 }, opt:{ pcr:1.35, spot:24700 } }, EN);
  assert.ok(bull.ok); assert.equal(bull.head, EN.vBull); assert.deepEqual(bull.src, ["srcIdx", "srcScan", "srcDhan"]);
  var trap = niftyAnswer({ idx:{ NIFTY:{ ltp:24560, chgPct:0.2, high:24650, low:24480 } }, levels:LEVELS,
    breadth:{ adv:20, dec:29, unch:1, total:50 }, opt:null }, EN);
  assert.equal(trapCheck({ ltp:24560, high:24650, low:24480 }, z), "bull");
  assert.equal(trap.head, EN.vTrapBull);
  assert.ok(trap.lines.some(function(l){ return l.t == EN.nPcrNa; }), "PCR missing is said, not guessed");
  var none = niftyAnswer({ idx:{}, levels:[], breadth:null, opt:null }, EN);
  assert.equal(none.ok, false); assert.equal(none.head, EN.na);
});

test("mentor: sector momentum, VIX and option chain answers", function(){
  var sec = sectorAnswer({ sectors:[{ sym:"NIFTY IT", chgPct:1.9, chg1w:3.1 }, { sym:"NIFTY BANK", chgPct:-0.4, chg1w:0.2 },
    { sym:"NIFTY AUTO", chgPct:0.6 }, { sym:"NIFTY METAL", chgPct:-1.5, chg1w:-2 }], benchmark:{ chgPct:0.3 } }, EN);
  assert.ok(sec.ok); assert.equal(sec.head, "Strongest sector today: NIFTY IT (+1.90%)");
  assert.ok(sec.lines.some(function(l){ return l.t.indexOf("Weakest: NIFTY METAL") == 0; }));
  assert.ok(sec.lines.some(function(l){ return l.t.indexOf("2 of 4 sectors") >= 0; }));
  assert.equal(sectorAnswer({ sectors:[] }, EN).ok, false);
  var vx = vixAnswer({ idx:{ VIX:{ ltp:19.4, chgPct:6.1 }, NIFTY:{ ltp:24500, high:24650, low:24300 } } }, EN);
  assert.equal(vx.head, EN.vixHigh); assert.equal(vx.lines.length, 3);
  assert.equal(vixAnswer({ idx:{} }, EN).ok, false);
  var op = optionsAnswer({ sym:"NIFTY", opt:{ pcr:0.7, spot:24480, maxPain:24500, expiry:"2026-12-23", callWall:{ strike:24600 }, putWall:{ strike:24300 } } }, EN);
  assert.equal(op.head, EN.bias_bearHead); assert.ok(op.lines.some(function(l){ return l.t.indexOf("between the Put Wall 24,300 and Call Wall 24,600") >= 0; }));
  assert.equal(optionsAnswer({ opt:null }, EN).head, EN.oNa);
});

test("mentor: risk-reward check and journal review", function(){
  assert.equal(rrCheck({ entry:100, stop:105, target:110 }).error, "rrWrong");
  assert.equal(rrCheck({ entry:"", stop:95, target:110 }).error, "rrErr");
  var c = rrCheck({ entry:100, stop:95, target:112, qty:10 });
  assert.equal(c.rr, 2.4); assert.equal(c.breakeven, 29); assert.ok(c.long);
  var s = rrCheck({ entry:100, stop:104, target:94 });
  assert.equal(s.long, false); assert.equal(s.rr, 1.5);
  var st = deskStats([T("Breakout", 100), T("Breakout", -50), T("Scalping", 80), T("Scalping", -40), T("Reversal", -30)]);
  var a = rrAnswer({ entry:100, stop:95, target:112, qty:10 }, st, EN);
  assert.equal(a.head, "Risk-reward 1 : 2.40"); assert.equal(a.tone, "up");
  assert.ok(a.lines.some(function(l){ return l.t.indexOf("40% over 5 trades, above that level") >= 0; }));
  assert.equal(journalAnswer(deskStats([T("Breakout", 1)]), EN).ok, false);
  var j = journalAnswer(deskStats([T("Breakout", 100, "FOMO"), T("Breakout", -50, "FOMO"), T("Scalping", 80, "Followed Plan")]), EN);
  assert.ok(j.head.indexOf("FOMO, in 2 of 3 trades") >= 0);
  assert.ok(j.lines.some(function(l){ return l.t == EN.tips.FOMO; }));
});

test("language packs: Telugu and Hindi cover every key and placeholder", function(){
  assert.deepEqual(DESK_LANGS, ["en", "te", "hi"]);
  QUESTIONS.forEach(function(q){ assert.ok(EN["q_" + q], "question text " + q); });
  ["te", "hi"].forEach(function(l){
    var p = deskText(l);
    Object.keys(EN).forEach(function(k){
      assert.ok(p[k] != null, l + " " + k);
      if(typeof EN[k] == "string"){
        var want = (EN[k].match(/\{\w+\}/g) || []).sort().join(",");
        var got = (p[k].match(/\{\w+\}/g) || []).sort().join(",");
        assert.equal(got, want, l + " placeholders in " + k);
      }
    });
    assert.notEqual(p.q_nifty, EN.q_nifty, l + " is translated");
    SETUPS.forEach(function(s){ assert.ok(p.setupNames[s], l + " setup " + s); });
    TAGS.forEach(function(t){ assert.ok(p.tagNames[t], l + " tag " + t); });
  });
  var te = niftyAnswer({ idx:{ NIFTY:{ ltp:24700, chgPct:0.8 } }, levels:LEVELS, breadth:{ adv:36, dec:13, total:50 }, opt:{ pcr:1.35 } }, deskText("te"));
  assert.equal(te.head, deskText("te").vBull);
});

test("wiring: More entry, known tab, Home quick card, shared journal storage", function(){
  var app = read("src/App.jsx");
  assert.ok(/KNOWN_TABS = \[[^\]]*"prodesk"/.test(app), "prodesk is a known tab");
  assert.ok(app.indexOf('{id:"prodesk"') >= 0, "More entry");
  assert.ok(app.indexOf('tab=="prodesk"') >= 0 && app.indexOf("<ProTraderDesk") >= 0, "screen route");
  var hub = read("src/screens/home/HomeHub.jsx");
  assert.ok(hub.indexOf("<HomeTraderDesk") >= 0 && hub.indexOf("<HomeTraderDesk") < hub.indexOf("<HomeQuickTiles"));
  assert.ok(read("src/screens/ProTraderDesk.jsx").indexOf("useTradingJournal()") >= 0);
  assert.ok(read("src/hooks/useTradingJournal.js").indexOf("pnlManual") >= 0);
  requestDesk("mentor"); assert.equal(takeDesk(), "mentor"); assert.equal(takeDesk(), "journal");
});

test("new files follow the repo style: no backtick, no triple-equals, ASCII only, no fetch, no random", function(){
  ["src/desk/deskModel.js", "src/desk/mentorModel.js", "src/desk/deskLang.js", "src/desk/deskNav.js",
   "src/screens/ProTraderDesk.jsx", "src/screens/home/HomeTraderDesk.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(s.indexOf("`") < 0, f + " backtick");
    assert.ok(s.indexOf("===") < 0, f + " triple-equals");
    assert.ok(!/[^\x00-\x7f]/.test(s), f + " non-ASCII");
    assert.ok(s.indexOf("Math.random") < 0 && s.indexOf("fetch(") < 0, f + " no random / own fetch");
  });
});
