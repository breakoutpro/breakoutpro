// Voice Market Co-Pilot (screen "voice"): question -> intent, live-data
// answers in English / Telugu / Hindi, spoken text, wording policy, file rules.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { detectIntent, findStock, normalize } from "../src/voice/copilotIntent.js";
import { answerFor, spokenText, flowKey, indexAnswer } from "../src/voice/copilotModel.js";
import { copilotText, copilotLang } from "../src/voice/copilotLang.js";
import { deskText } from "../src/desk/deskLang.js";

var LANGS = ["en", "te", "hi"];

var DATA = {
  idx:{ NIFTY:{ ltp:24500, chgPct:0.42, high:24620, low:24380 }, BANKNIFTY:{ ltp:52100, chgPct:-0.3, high:52500, low:51900 }, VIX:{ ltp:14.2, chgPct:-2.1 } },
  levels:[
    { sym:"NIFTY", prevDate:"2026-12-18", prevHigh:24600, prevLow:24300, prevClose:24450, ltp:24500 },
    { sym:"BANKNIFTY", prevDate:"2026-12-18", prevHigh:52400, prevLow:51800, prevClose:52200, ltp:52100 },
    { sym:"RELIANCE", prevDate:"2026-12-18", prevHigh:1300, prevLow:1270, prevClose:1290, ltp:1295 }
  ],
  breadth:{ adv:30, dec:18, unch:2, total:50 },
  sectors:[{ sym:"NIFTY IT", chgPct:1.2, chg1w:2.5 }, { sym:"NIFTY BANK", chgPct:-0.3, chg1w:0.4 }, { sym:"NIFTY AUTO", chgPct:0.5, chg1w:1.1 }, { sym:"NIFTY FMCG", chgPct:-0.8, chg1w:-1.0 }],
  benchmark:{ sym:"NIFTY", chgPct:0.42 },
  movers:[{ sym:"RELIANCE", ltp:1295, chgPct:0.39, ema20:1280, ema50:1300, rsi14:55.4, volRatio:1.8, high52:1600, low52:1100 }, { sym:"TITAN", ltp:3400, chgPct:-1, ema20:3450, ema50:3500, rsi14:28 }],
  opt:{ pcr:1.05, spot:24500, expiry:"2026-12-24", maxPain:24400, callWall:{ strike:25000 }, putWall:{ strike:24000 } },
  optSym:"NIFTY",
  fii:{ date:"18-Dec-2026", fii:{ buy:12000, sell:13500, net:-1500 }, dii:{ buy:11000, sell:9000, net:2000 } }
};

test("questions in English, Telugu, Hindi and Telugu-in-English map to the right live answer", function(){
  var syms = DATA.movers.map(function(m){ return m.sym; });
  var cases = [
    ["NIFTY ippudu ela undi?", "index", "NIFTY"],
    ["\u0c28\u0c3f\u0c2b\u0c4d\u0c1f\u0c40 \u0c07\u0c2a\u0c4d\u0c2a\u0c41\u0c21\u0c41 \u0c0e\u0c32\u0c3e \u0c09\u0c02\u0c26\u0c3f?", "index", "NIFTY"],
    ["\u092c\u0948\u0902\u0915 \u0928\u093f\u092b\u094d\u091f\u0940 \u0915\u0948\u0938\u093e \u0939\u0948?", "index", "BANKNIFTY"],
    ["bank nifty pcr", "options", "BANKNIFTY"],
    ["What is the NIFTY option chain OI saying?", "options", "NIFTY"],
    ["FII DII data", "fii"],
    ["India VIX", "vix"],
    ["which sector is moving", "sector"],
    ["How is Reliance?", "stock", "RELIANCE"],
    ["HDFC Bank ela undi", "stock", "HDFCBANK"],
    ["\u0c30\u0c3f\u0c32\u0c2f\u0c28\u0c4d\u0c38\u0c4d \u0c0e\u0c32\u0c3e \u0c09\u0c02\u0c26\u0c3f", "stock", "RELIANCE"],
    ["titan", "stock", "TITAN"],
    ["what is the point", "help"],
    ["", "help"]
  ];
  cases.forEach(function(cs){
    var it = detectIntent(cs[0], syms);
    assert.equal(it.k, cs[1], cs[0]);
    if(cs[2]) assert.equal(it.sym, cs[2], cs[0]);
  });
  assert.equal(findStock("kotak mahindra bank"), "KOTAKBANK");
  assert.equal(normalize("  NIFTY\u200c ??"), "nifty");
});

test("every quick question in every language gets a live-data answer, not help", function(){
  var want = ["index", "index", "options", "vix", "sector", "fii", "stock"];
  LANGS.forEach(function(l){
    var q = copilotText(l).quick;
    assert.equal(q.length, want.length, l);
    q.forEach(function(s, i){ assert.equal(detectIntent(s, ["RELIANCE"]).k, want[i], l + ": " + s); });
    assert.equal(detectIntent(q[1]).sym, "BANKNIFTY", l);
  });
});

test("answers use live numbers: CPR, pivots, breadth, PCR, EMA, RSI, FII / DII", function(){
  var dtx = deskText("en"), vtx = copilotText("en");
  var a = indexAnswer("NIFTY", DATA, dtx, vtx);
  assert.equal(a.ok, true);
  assert.match(a.head, /NIFTY 24,500\.00 \(\+0\.42% today\)/);
  var all = a.lines.map(function(l){ return l.t; }).join(" | ");
  assert.match(all, /CPR/);
  assert.match(all, /Pivot 24,450\.00/);
  assert.match(all, /30 of 50/);
  assert.match(all, /PCR 1\.05/);
  assert.deepEqual(a.src, ["srcIdx", "srcScan", "srcDhan"]);

  var b = answerFor({ k:"index", sym:"BANKNIFTY" }, DATA, dtx, vtx);
  assert.match(b.head, /Bank Nifty 52,100\.00/);
  assert.ok(!/PCR/.test(b.lines.map(function(l){ return l.t; }).join(" ")), "NIFTY chain is not shown as Bank Nifty");
  assert.equal(answerFor({ k:"options", sym:"BANKNIFTY" }, DATA, dtx, vtx).ok, false, "no Bank Nifty chain loaded -> unavailable");

  var s = answerFor({ k:"stock", sym:"RELIANCE" }, DATA, dtx, vtx);
  var st = s.lines.map(function(l){ return l.t; }).join(" | ");
  assert.match(st, /above EMA 20 \(1,280\.00\) and below EMA 50 \(1,300\.00\)/);
  assert.match(st, /RSI 14 is 55\.4: between 30 and 70/);
  assert.match(st, /1\.80 times/);

  var f = answerFor({ k:"fii" }, DATA, dtx, vtx);
  assert.equal(f.ok, true);
  assert.match(f.lines[0].t, /FII net -1,500\.00 crore/);
  assert.equal(flowKey(DATA.fii.fii, DATA.fii.dii), "flow_diiCover");

  assert.equal(answerFor({ k:"options", sym:"NIFTY" }, DATA, dtx, vtx).ok, true);
  assert.equal(answerFor({ k:"vix" }, DATA, dtx, vtx).ok, true);
  assert.equal(answerFor({ k:"sector" }, DATA, dtx, vtx).ok, true);
});

test("missing data says unavailable and never shows a made-up number", function(){
  var dtx = deskText("te"), vtx = copilotText("te");
  ["index", "stock", "fii", "vix", "sector", "options"].forEach(function(k){
    var a = answerFor({ k:k, sym:k == "stock" ? "TCS" : "NIFTY" }, {}, dtx, vtx);
    assert.equal(a.ok, false, k);
    assert.equal(/\d{3,}/.test(a.head), false, k + " " + a.head);
  });
});

test("spoken text turns ranges and percent into words in each language", function(){
  LANGS.forEach(function(l){
    var dtx = deskText(l), vtx = copilotText(l);
    var t = spokenText(answerFor({ k:"index", sym:"NIFTY" }, DATA, dtx, vtx), vtx);
    assert.ok(t.length > 20, l);
    assert.equal(/%|\s-\s|--/.test(t), false, l + ": " + t);
    assert.ok(t.indexOf(vtx.pct) >= 0, l);
  });
  assert.equal(copilotLang("ta"), "en");
  assert.equal(copilotLang("te"), "te");
});

test("wording policy: data words only in every pack and every answer", function(){
  var bad = /\b(bullish|bearish|buy|sell|target|stop ?loss|signal|tips?|recommend\w*|guarantee\w*|prediction|predict)\b/i;
  LANGS.forEach(function(l){
    var vtx = copilotText(l), dtx = deskText(l);
    Object.keys(copilotText("en")).forEach(function(k){ assert.ok(vtx[k] != null, l + " " + k); });
    var texts = [];
    Object.keys(vtx).forEach(function(k){ texts = texts.concat(vtx[k]); });
    [{ k:"index", sym:"NIFTY" }, { k:"index", sym:"BANKNIFTY" }, { k:"stock", sym:"RELIANCE" }, { k:"stock", sym:"TITAN" }, { k:"fii" }, { k:"options", sym:"NIFTY" }, { k:"help" }].forEach(function(it){
      var a = answerFor(it, DATA, dtx, vtx);
      texts.push(a.head);
      a.lines.forEach(function(x){ texts.push(x.t); });
    });
    texts.forEach(function(t){ if(typeof t == "string") assert.equal(bad.test(t), false, l + ": " + t); });
  });
});

test("co-pilot files follow the code rules and the screen is reachable", function(){
  ["src/voice/copilotLang.js", "src/voice/copilotIntent.js", "src/voice/copilotModel.js", "src/voice/CopilotParts.jsx", "src/screens/VoiceAssistant.jsx"].forEach(function(f){
    var s = fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.equal(/[^\x00-\x7F]/.test(s), false, f + " ascii");
    assert.equal(s.indexOf(String.fromCharCode(96)) >= 0, false, f + " backtick");
    assert.equal(/===|!==/.test(s), false, f + " triple");
  });
  var scr = fs.readFileSync(new URL("../src/screens/VoiceAssistant.jsx", import.meta.url), "utf8");
  assert.ok(scr.indexOf("/api/ai") < 0, "answers come from live app data, not the AI endpoint");
  assert.ok(scr.indexOf("useOptionChainSnapshot(\"BANKNIFTY\")") > 0);
  var mob = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.ok(mob.indexOf("[\"voice\",\"Voice Co-Pilot\"]") > 0, "Voice Co-Pilot in the phone More menu (Dec 24: clean header)");
  var app = fs.readFileSync(new URL("../src/components/GlobalHeader.jsx", import.meta.url), "utf8");
  assert.ok(app.indexOf("props.setTab(\"voice\")") > 0, "mic icon in the laptop header");
});
