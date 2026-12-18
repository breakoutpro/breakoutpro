// PCR band only (data, no Bullish / Bearish verdict, Dec 18): "bull" key =
// PCR above 1.2, "bear" key = below 0.8, "range" key = 0.8 to 1.2. The key
// names stay for the language packs; the words they show are data words.
function pcrBand(s){
  if(!s || typeof s.pcr != "number" || !isFinite(s.pcr)) return null;
  return s.pcr > 1.2 ? "bull" : (s.pcr < 0.8 ? "bear" : "range");
}
import { rupees } from "./deskModel.js";

// BreakoutPro - src/desk/mentorModel.js
// The AI Mentor of the Pro Trader Desk. Each quick question has one pure
// function that reads the live data the app already fetches and returns a
// short, data-backed answer in the trader's language (tx = deskText(lang)):
//   niftyAnswer   - "Is Nifty bullish or trapped right now?"
//                   NIFTY price vs prior-day CPR / pivots, NIFTY 50 breadth,
//                   option chain PCR, and a trap check (price went past
//                   yesterday's high or low and came back)
//   sectorAnswer  - "Which sector has highest momentum today?"
//   rrAnswer      - "Check my risk-reward before entry" (the trader's own
//                   numbers, compared with their own journal win rate)
//   vixAnswer     - India VIX band and NIFTY day range
//   optionsAnswer - PCR, Max Pain, Call Wall and Put Wall (Dhan chain)
//   journalAnswer - top mistake, best setup, Followed Plan win rate
// Inputs: idx = market-mood indices { NIFTY, VIX, ... }, levels / breadth /
// sectors / benchmark from /api/scanner-data, opt = option chain summary.
// Missing data -> ok:false and "Data unavailable"; nothing is guessed.
// Answers describe what the data shows. They never say buy or sell.
// Result: { ok, head, tone, lines:[{ t, tone }], src:[source keys] }
// tone: "up" | "down" | "warn" | "info" | "na"
// Rules: no backtick, no triple-equals, ASCII only.

function fin(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v * 100) / 100; }
export function fmt(str, o){
  return String(str || "").replace(/\{(\w+)\}/g, function(m, k){ return o && o[k] != null ? String(o[k]) : m; });
}
function n2(v, d){
  if(!fin(v)) return "--";
  var dd = d == null ? 2 : d;
  return v.toLocaleString("en-IN", { minimumFractionDigits:dd, maximumFractionDigits:dd });
}
function sp(v){ return fin(v) ? (v > 0 ? "+" : "") + v.toFixed(2) : "--"; }
function na(tx, src){ return { ok:false, head:tx.na, tone:"na", lines:[], src:src || [] }; }
function L(t, tone){ return { t:t, tone:tone || "info" }; }

function levelOf(levels, sym){
  var o = null;
  (levels || []).forEach(function(l){ if(l && l.sym == sym) o = l; });
  return o;
}

// Prior-day floor pivots + CPR (same maths as AI Market Guardian).
export function pivots(level){
  if(!level || !fin(level.prevHigh) || !fin(level.prevLow) || !fin(level.prevClose)) return null;
  var H = level.prevHigh, Lo = level.prevLow, C = level.prevClose;
  if(!(H > Lo)) return null;
  var P = (H + Lo + C) / 3, bc = (H + Lo) / 2, tc = 2 * P - bc;
  var R1 = 2 * P - Lo, S1 = 2 * P - H;
  return {
    pivot:r2(P), cprLow:r2(Math.min(bc, tc)), cprHigh:r2(Math.max(bc, tc)),
    rejLow:r2(Math.min(R1, H)), rejHigh:r2(Math.max(R1, H)),
    supLow:r2(Math.min(S1, Lo)), supHigh:r2(Math.max(S1, Lo)),
    prevHigh:H, prevLow:Lo
  };
}

// Where the price sits: key into the language pack + tone.
export function zoneKey(z, price){
  if(!z || !fin(price)) return null;
  if(price > z.rejHigh) return { k:"posAboveRej", tone:"up" };
  if(price >= z.rejLow) return { k:"posTestRej", tone:"warn" };
  if(price > z.cprHigh) return { k:"posAboveCpr", tone:"up" };
  if(price >= z.cprLow) return { k:"posInCpr", tone:"warn" };
  if(price > z.supHigh) return { k:"posBelowCpr", tone:"down" };
  if(price >= z.supLow) return { k:"posTestSup", tone:"warn" };
  return { k:"posBelowSup", tone:"down" };
}

// Trap check from today's high / low vs yesterday's high / low.
export function trapCheck(q, z){
  if(!q || !z || !fin(q.ltp)) return null;
  if(fin(q.high) && q.high > z.prevHigh && q.ltp < z.prevHigh) return "bull";
  if(fin(q.low) && q.low < z.prevLow && q.ltp > z.prevLow) return "bear";
  return null;
}

export function niftyAnswer(d, tx){
  var idx = (d && d.idx) || {};
  var q = idx.NIFTY && fin(idx.NIFTY.ltp) ? idx.NIFTY : null;
  var lvl = levelOf(d && d.levels, "NIFTY");
  var z = pivots(lvl);
  var price = q ? q.ltp : (lvl && fin(lvl.ltp) ? lvl.ltp : null);
  if(price == null) return na(tx, ["srcIdx"]);
  var lines = [], votes = 0, src = ["srcIdx"];
  lines.push(L(fmt(tx.nPrice, { p:n2(price), c:q && fin(q.chgPct) ? sp(q.chgPct) : "--" }), q && fin(q.chgPct) ? (q.chgPct >= 0 ? "up" : "down") : "info"));
  var zk = zoneKey(z, price);
  if(zk){
    src.push("srcScan");
    var o = { lo:"", hi:"", v:"" };
    if(zk.k == "posAboveRej"){ o.v = n2(z.rejHigh); }
    else if(zk.k == "posTestRej"){ o.lo = n2(z.rejLow); o.hi = n2(z.rejHigh); }
    else if(zk.k == "posTestSup"){ o.lo = n2(z.supLow); o.hi = n2(z.supHigh); }
    else if(zk.k == "posBelowSup"){ o.v = n2(z.supLow); }
    else { o.lo = n2(z.cprLow); o.hi = n2(z.cprHigh); }
    lines.push(L(fmt(tx[zk.k], o), zk.tone));
    if(zk.tone == "up") votes++; else if(zk.tone == "down") votes--;
  }
  var b = d && d.breadth;
  var bTone = null;
  if(b && fin(b.adv) && fin(b.dec) && (b.adv + b.dec) > 0){
    var tot = fin(b.total) ? b.total : b.adv + b.dec + (b.unch || 0);
    bTone = b.adv >= b.dec * 1.5 ? "up" : (b.dec >= b.adv * 1.5 ? "down" : "warn");
    lines.push(L(fmt(tx.nBreadth, { a:b.adv, d:b.dec, t:tot }), bTone));
    if(bTone == "up") votes++; else if(bTone == "down") votes--;
    if(src.indexOf("srcScan") < 0) src.push("srcScan");
  }
  var bias = pcrBand(d && d.opt);
  if(bias){
    src.push("srcDhan");
    lines.push(L(fmt(tx.nPcr, { pcr:d.opt.pcr.toFixed(2), b:tx["bias_" + bias] }), "info"));
  } else {
    lines.push(L(tx.nPcrNa, "na"));
  }
  var trap = trapCheck(q, z);
  if(trap == "bull") lines.push(L(fmt(tx.nTrapBull, { h:n2(z.prevHigh) }), "down"));
  else if(trap == "bear") lines.push(L(fmt(tx.nTrapBear, { l:n2(z.prevLow) }), "up"));
  else if(q && fin(q.chgPct) && bTone){
    if(q.chgPct > 0 && bTone == "down") lines.push(L(tx.nDivergeUp, "warn"));
    else if(q.chgPct < 0 && bTone == "up") lines.push(L(tx.nDivergeDown, "warn"));
    else if(z) lines.push(L(tx.nNoTrap, "info"));
  } else if(z) lines.push(L(tx.nNoTrap, "info"));
  if(trap) lines.push(L(tx.nTipTrap, "info"));
  var head, tone;
  if(trap == "bull"){ head = tx.vTrapBull; tone = "down"; }
  else if(trap == "bear"){ head = tx.vTrapBear; tone = "up"; }
  else if(votes >= 2){ head = tx.vBull; tone = "up"; }
  else if(votes <= -2){ head = tx.vBear; tone = "down"; }
  else { head = tx.vMixed; tone = "warn"; }
  return { ok:true, head:head, tone:tone, lines:lines, src:src };
}

export function sectorAnswer(d, tx){
  var list = ((d && d.sectors) || []).filter(function(s){ return s && s.sym && fin(s.chgPct); }).slice();
  if(!list.length) return na(tx, ["srcScan"]);
  list.sort(function(a, b){ return b.chgPct - a.chgPct; });
  var top = list[0];
  var lines = [];
  list.slice(0, 3).forEach(function(s, i){
    lines.push(L(fmt(fin(s.chg1w) ? tx.sRow : tx.sRowDay, { i:i + 1, s:s.sym, c:sp(s.chgPct), w:sp(s.chg1w) }), s.chgPct >= 0 ? "up" : "down"));
  });
  if(list.length > 3){
    var w = list[list.length - 1];
    lines.push(L(fmt(tx.sWeak, { s:w.sym, c:sp(w.chgPct) }), w.chgPct >= 0 ? "up" : "down"));
  }
  var bm = d && d.benchmark;
  if(bm && fin(bm.chgPct)){
    var beat = list.filter(function(s){ return s.chgPct > bm.chgPct; }).length;
    lines.push(L(fmt(tx.sVsNifty, { c:sp(bm.chgPct), n:beat, t:list.length }), "info"));
  }
  return { ok:true, head:fmt(tx.sTop, { s:top.sym, c:sp(top.chgPct) }), tone:top.chgPct >= 0 ? "up" : "down", lines:lines, src:["srcScan"] };
}

// f: { entry, stop, target, qty } as typed. stats: deskStats() of the journal.
export function rrCheck(f){
  function n(v){ var x = typeof v == "number" ? v : parseFloat(String(v == null ? "" : v).replace(/,/g, "")); return fin(x) ? x : null; }
  var e = n(f && f.entry), s = n(f && f.stop), t = n(f && f.target), q = n(f && f.qty);
  if(e == null || s == null || t == null || e <= 0 || s <= 0 || t <= 0) return { error:"rrErr" };
  var long = t > e;
  if((long && !(s < e)) || (!long && !(s > e)) || t == e) return { error:"rrWrong" };
  var risk = Math.abs(e - s), reward = Math.abs(t - e);
  var rr = reward / risk;
  return { long:long, risk:r2(risk), reward:r2(reward), rr:r2(rr), breakeven:Math.round(100 / (1 + rr)),
    qty:q != null && q > 0 ? q : null };
}

export function rrAnswer(f, stats, tx){
  var c = rrCheck(f);
  if(c.error) return { ok:false, head:tx[c.error], tone:"na", lines:[], src:[] };
  var lines = [];
  lines.push(L(fmt(tx.rrLine, { dir:c.long ? tx.dirLong : tx.dirShort, r:n2(c.risk), w:n2(c.reward) }), "info"));
  if(c.qty) lines.push(L(fmt(tx.rrRiskAmt, { r:rupees(r2(c.risk * c.qty)), w:rupees(r2(c.reward * c.qty)), q:c.qty }), "info"));
  var verdict = c.rr >= 2 ? "rrGood" : (c.rr >= 1.5 ? "rrOk" : "rrWeak");
  lines.push(L(tx[verdict], verdict == "rrGood" ? "up" : (verdict == "rrOk" ? "warn" : "down")));
  lines.push(L(fmt(tx.rrBreakeven, { x:c.rr.toFixed(2), b:c.breakeven }), "info"));
  var src = [];
  if(stats && stats.total >= 5 && fin(stats.winRate)){
    var above = stats.winRate > c.breakeven;
    lines.push(L(fmt(tx.rrYour, { w:stats.winRate, n:stats.total, v:above ? tx.rrAbove : tx.rrBelow }), above ? "up" : "down"));
    src.push("srcJournal");
  } else {
    lines.push(L(tx.rrNoJournal, "na"));
  }
  return { ok:true, head:fmt(tx.rrRatio, { x:c.rr.toFixed(2) }), tone:verdict == "rrGood" ? "up" : (verdict == "rrOk" ? "warn" : "down"), lines:lines, src:src };
}

export function vixAnswer(d, tx){
  var idx = (d && d.idx) || {};
  var v = idx.VIX && fin(idx.VIX.ltp) ? idx.VIX : null;
  if(!v) return na(tx, ["srcIdx"]);
  var band = v.ltp < 13 ? "Low" : (v.ltp <= 18 ? "Normal" : "High");
  var tone = band == "High" ? "down" : (band == "Low" ? "up" : "warn");
  var lines = [L(fmt(tx.vixLine, { v:v.ltp.toFixed(2), c:fin(v.chgPct) ? sp(v.chgPct) : "--" }), tone)];
  lines.push(L(tx["vixTip" + band], "info"));
  var n = idx.NIFTY;
  if(n && fin(n.high) && fin(n.low) && fin(n.ltp) && n.high >= n.low){
    lines.push(L(fmt(tx.vixRange, { lo:n2(n.low), hi:n2(n.high), p:(((n.high - n.low) / n.ltp) * 100).toFixed(2) }), "info"));
  }
  return { ok:true, head:tx["vix" + band], tone:tone, lines:lines, src:["srcIdx"] };
}

export function optionsAnswer(d, tx){
  var s = d && d.opt;
  if(!s || !fin(s.pcr)) return { ok:false, head:tx.oNa, tone:"na", lines:[], src:["srcDhan"] };
  var lines = [];
  if(fin(s.spot)) lines.push(L(fmt(tx.oSpot, { sym:d.sym || "NIFTY", s:n2(s.spot), e:s.expiry || "--" }), "info"));
  var bias = pcrBand(s);
  var bt = "info";
  lines.push(L(fmt(tx.nPcr, { pcr:s.pcr.toFixed(2), b:tx["bias_" + bias] }), bt));
  if(fin(s.maxPain) && fin(s.spot)){
    var diff = r2(s.spot - s.maxPain);
    lines.push(L(fmt(tx.oMaxPain, { m:n2(s.maxPain, 0), d:n2(Math.abs(diff), 0), ab:diff >= 0 ? tx.above : tx.below }), "info"));
  }
  var cw = s.callWall && fin(s.callWall.strike) ? s.callWall.strike : null;
  var pw = s.putWall && fin(s.putWall.strike) ? s.putWall.strike : null;
  if(cw != null && pw != null){
    lines.push(L(fmt(tx.oWalls, { cw:n2(cw, 0), pw:n2(pw, 0) }), "info"));
    if(fin(s.spot)){
      if(s.spot > cw) lines.push(L(tx.oAbove, "info"));
      else if(s.spot < pw) lines.push(L(tx.oBelow, "info"));
      else lines.push(L(fmt(tx.oInside, { cw:n2(cw, 0), pw:n2(pw, 0) }), "info"));
    }
  }
  return { ok:true, head:tx["bias_" + bias + "Head"], tone:bt, lines:lines, src:["srcDhan"] };
}

export function journalAnswer(stats, tx){
  var st = stats || { total:0 };
  if(st.total < 3) return { ok:false, head:fmt(tx.jFew, { n:st.total || 0 }), tone:"na", lines:[], src:["srcJournal"] };
  var lines = [];
  lines.push(L(fmt(tx.jOverall, { w:st.winRate, p:rupees(st.netPnl, true), n:st.total }), st.netPnl >= 0 ? "up" : "down"));
  if(st.bestSetup) lines.push(L(fmt(tx.jBest, { s:tx.setupNames[st.bestSetup.name] || st.bestSetup.name, w:st.bestSetup.winRate, n:st.bestSetup.trades, p:rupees(st.bestSetup.net, true) }), st.bestSetup.net >= 0 ? "up" : "down"));
  if(st.planRate) lines.push(L(fmt(tx.jPlan, { w:st.planRate.winRate, n:st.planRate.trades }), "info"));
  var head;
  if(st.topMistake){
    var m = st.topMistake;
    head = fmt(tx.jTop, { tag:tx.tagNames[m.tag] || m.tag, n:m.count, t:st.total, p:rupees(m.net, true) });
    if(tx.tips[m.tag]) lines.push(L(tx.tips[m.tag], "info"));
  } else {
    head = fmt(tx.jNoMistake, { n:st.total });
  }
  return { ok:true, head:head, tone:st.topMistake ? "down" : "info", lines:lines, src:["srcJournal"] };
}

export var QUESTIONS = ["nifty", "sector", "rr", "vix", "options", "journal"];
