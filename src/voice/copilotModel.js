// BreakoutPro - src/voice/copilotModel.js
// Builds the Voice Market Co-Pilot's answer from the live data the app
// already fetches, in the trader's language. Pure (no React), so tests can
// import it.
//   answerFor(intent, d, dtx, vtx) -> { ok, head, tone, lines:[{t,tone}], src }
//     intent from copilotIntent.detectIntent
//     d = { idx (market-mood indices), levels, breadth, sectors, benchmark,
//           movers (from /api/scanner-data), opt (option chain summary),
//           optSym (which index opt is for), fii (FII / DII data or null) }
//     dtx = deskText(lang) (Pro Trader Desk mentor words), vtx = copilotText(lang)
//   spokenText(ans, vtx) -> the words the phone reads aloud
// NIFTY options, VIX and sectors reuse the AI Mentor functions so the screen
// and the Pro Trader Desk always agree. Missing data -> ok:false and
// "Data unavailable"; no number is ever guessed. Answers describe the data;
// they never say buy or sell and never give a Bullish / Bearish verdict.
// Rules: no backtick, no triple-equals, ASCII only.

import { pivots, zoneKey, trapCheck, fmt, optionsAnswer, vixAnswer, sectorAnswer } from "../desk/mentorModel.js";

function fin(v){ return typeof v == "number" && isFinite(v); }
function n2(v, d){
  if(!fin(v)) return "--";
  var dd = d == null ? 2 : d;
  return v.toLocaleString("en-IN", { minimumFractionDigits:dd, maximumFractionDigits:dd });
}
function sp(v){ return fin(v) ? (v > 0 ? "+" : "") + v.toFixed(2) : "--"; }
function L(t, tone){ return { t:t, tone:tone || "info" }; }
function na(head, src){ return { ok:false, head:head, tone:"na", lines:[], src:src || [] }; }

function find(list, sym){
  var o = null;
  (list || []).forEach(function(x){ if(x && x.sym == sym) o = x; });
  return o;
}

function zoneLine(z, price, dtx){
  var zk = zoneKey(z, price);
  if(!zk) return null;
  var o = { lo:"", hi:"", v:"" };
  if(zk.k == "posAboveRej"){ o.v = n2(z.rejHigh); }
  else if(zk.k == "posTestRej"){ o.lo = n2(z.rejLow); o.hi = n2(z.rejHigh); }
  else if(zk.k == "posTestSup"){ o.lo = n2(z.supLow); o.hi = n2(z.supHigh); }
  else if(zk.k == "posBelowSup"){ o.v = n2(z.supLow); }
  else { o.lo = n2(z.cprLow); o.hi = n2(z.cprHigh); }
  return L(fmt(dtx[zk.k], o), zk.tone);
}

function pcrLine(s, dtx){
  if(!s || !fin(s.pcr)) return null;
  var band = s.pcr > 1.2 ? "bull" : (s.pcr < 0.8 ? "bear" : "range");
  return L(fmt(dtx.nPcr, { pcr:s.pcr.toFixed(2), b:dtx["bias_" + band] }), "info");
}

// NIFTY or BANKNIFTY: price, where it sits against yesterday's CPR / pivots,
// the pivot numbers, NIFTY 50 breadth (NIFTY only), PCR and a trap check.
export function indexAnswer(sym, d, dtx, vtx){
  var idx = (d && d.idx) || {};
  var q = idx[sym] && fin(idx[sym].ltp) ? idx[sym] : null;
  var lvl = find(d && d.levels, sym);
  var price = q ? q.ltp : (lvl && fin(lvl.ltp) ? lvl.ltp : null);
  var name = sym == "BANKNIFTY" ? "Bank Nifty" : "NIFTY";
  if(price == null) return na(dtx.na, ["srcIdx"]);
  var chg = q && fin(q.chgPct) ? q.chgPct : null;
  var lines = [], src = ["srcIdx"];
  var z = pivots(lvl);
  var zl = zoneLine(z, price, dtx);
  if(zl){
    lines.push(zl);
    lines.push(L(fmt(vtx.pivotLine, { pv:n2(z.pivot), lo:n2(z.cprLow), hi:n2(z.cprHigh), h:n2(z.prevHigh), l:n2(z.prevLow) }), "info"));
    src.push("srcScan");
  }
  var b = d && d.breadth;
  if(sym == "NIFTY" && b && fin(b.adv) && fin(b.dec) && (b.adv + b.dec) > 0){
    var tot = fin(b.total) ? b.total : b.adv + b.dec + (b.unch || 0);
    var bt = b.adv >= b.dec * 1.5 ? "up" : (b.dec >= b.adv * 1.5 ? "down" : "warn");
    lines.push(L(fmt(dtx.nBreadth, { a:b.adv, d:b.dec, t:tot }), bt));
    if(src.indexOf("srcScan") < 0) src.push("srcScan");
  }
  var pl = d && d.optSym == sym ? pcrLine(d.opt, dtx) : null;
  if(pl){ lines.push(pl); src.push("srcDhan"); }
  var trap = trapCheck(q, z);
  if(trap == "bull") lines.push(L(fmt(vtx.trapUp, { sym:name, h:n2(z.prevHigh) }), "warn"));
  else if(trap == "bear") lines.push(L(fmt(vtx.trapDown, { sym:name, l:n2(z.prevLow) }), "warn"));
  return {
    ok:true,
    head:fmt(vtx.idxHead, { sym:name, p:n2(price), c:chg != null ? sp(chg) : "--" }),
    tone:chg == null ? "info" : (chg >= 0 ? "up" : "down"),
    lines:lines, src:src
  };
}

// One NIFTY 50 stock from the daily scan: price, change, EMA 20 / 50, RSI 14,
// volume against its 15-day average, CPR zone and 52-week range.
export function stockAnswer(sym, d, dtx, vtx){
  var m = find(d && d.movers, sym);
  if(!m || !fin(m.ltp)) return na(fmt(vtx.stNa, { s:sym }), ["srcStock"]);
  var lines = [];
  if(fin(m.ema20) && fin(m.ema50)){
    lines.push(L(fmt(vtx.stEma, {
      a20:m.ltp >= m.ema20 ? vtx.aboveW : vtx.belowW, e20:n2(m.ema20),
      a50:m.ltp >= m.ema50 ? vtx.aboveW : vtx.belowW, e50:n2(m.ema50)
    }), m.ltp >= m.ema20 && m.ltp >= m.ema50 ? "up" : (m.ltp < m.ema20 && m.ltp < m.ema50 ? "down" : "warn")));
  }
  if(fin(m.rsi14)){
    var band = m.rsi14 > 70 ? vtx.rsiHi : (m.rsi14 < 30 ? vtx.rsiLo : vtx.rsiMid);
    lines.push(L(fmt(vtx.stRsi, { r:m.rsi14.toFixed(1), band:band }), m.rsi14 > 70 || m.rsi14 < 30 ? "warn" : "info"));
  }
  var zl = zoneLine(pivots(find(d && d.levels, sym)), m.ltp, dtx);
  if(zl) lines.push(zl);
  if(fin(m.volRatio)) lines.push(L(fmt(vtx.stVol, { v:m.volRatio.toFixed(2) }), m.volRatio >= 1.5 ? "warn" : "info"));
  if(fin(m.high52) && fin(m.low52)) lines.push(L(fmt(vtx.st52, { lo:n2(m.low52), hi:n2(m.high52) }), "info"));
  return {
    ok:true,
    head:fmt(vtx.stHead, { s:sym, p:n2(m.ltp), c:sp(m.chgPct) }),
    tone:fin(m.chgPct) ? (m.chgPct >= 0 ? "up" : "down") : "info",
    lines:lines, src:["srcStock"]
  };
}

export function flowKey(fii, dii){
  if(!fii || !dii || !fin(fii.net) || !fin(dii.net)) return null;
  var f = fii.net, dd = dii.net;
  if(f >= 0 && dd >= 0) return "flow_bothBuy";
  if(f < 0 && dd < 0) return "flow_bothSell";
  if(f < 0) return dd >= -f ? "flow_diiCover" : "flow_fiiSellMore";
  return f >= -dd ? "flow_fiiCover" : "flow_diiSellMore";
}

function cr(v, signed){
  if(!fin(v)) return "--";
  var s = Math.abs(v).toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });
  return (v > 0 ? (signed ? "+" : "") : (v < 0 ? "-" : "")) + s;
}

export function fiiAnswer(data, vtx){
  if(!data || (!data.fii && !data.dii)) return na(vtx.fiiNa, ["srcFii"]);
  var lines = [];
  [["fii", vtx.fiiLine], ["dii", vtx.diiLine]].forEach(function(g){
    var o = data[g[0]];
    if(o && fin(o.net)) lines.push(L(fmt(g[1], { v:cr(o.net, true), b:cr(o.buy), s:cr(o.sell) }), o.net >= 0 ? "up" : "down"));
  });
  var fk = flowKey(data.fii, data.dii);
  if(fk) lines.push(L(vtx[fk], "info"));
  return { ok:true, head:fmt(vtx.fiiHead, { d:data.date || "--" }), tone:"info", lines:lines, src:["srcFii"] };
}

export function helpAnswer(vtx){
  return { ok:true, help:true, head:vtx.helpHead, tone:"info", lines:vtx.helpLines.map(function(t){ return L(t, "info"); }), src:[] };
}

export function answerFor(intent, d, dtx, vtx){
  var k = intent && intent.k;
  var data = d || {};
  if(k == "index") return indexAnswer(intent.sym || "NIFTY", data, dtx, vtx);
  if(k == "stock") return stockAnswer(intent.sym, data, dtx, vtx);
  if(k == "fii") return fiiAnswer(data.fii, vtx);
  if(k == "vix") return vixAnswer(data, dtx);
  if(k == "sector") return sectorAnswer(data, dtx);
  if(k == "options"){
    var sym = intent.sym || "NIFTY";
    if(data.optSym != sym) return { ok:false, head:dtx.oNa, tone:"na", lines:[], src:["srcDhan"] };
    return optionsAnswer({ opt:data.opt, sym:sym == "BANKNIFTY" ? "Bank Nifty" : "NIFTY" }, dtx);
  }
  return helpAnswer(vtx);
}

// What the phone reads aloud: the head and up to max lines, with ranges,
// percent signs and empty values turned into words.
export function spokenText(ans, vtx, max){
  if(!ans) return "";
  var n = max == null ? 5 : max;
  var parts = [ans.head].concat((ans.lines || []).slice(0, n).map(function(l){ return l.t; }));
  return parts.map(function(t){ return String(t || "").replace(/[.\u0964\s]+$/, ""); }).join(". ")
    .replace(/\s-\s/g, " " + vtx.rangeTo + " ")
    .replace(/%/g, " " + vtx.pct)
    .replace(/\(--\s*[^)]*\)/g, "")
    .replace(/--/g, "")
    .replace(/\s\/\s/g, " ")
    .replace(/\.\s*\./g, ".")
    .replace(/\s+/g, " ")
    .trim();
}
