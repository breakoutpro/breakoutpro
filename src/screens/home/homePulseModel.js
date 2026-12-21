import { radarRows } from "./homeHubModel.js";
import { calcCpr } from "../../utils/cprLevels.js";
import { fmtCr } from "../../state/fiiDiiModel.js";

// BreakoutPro - home/homePulseModel.js
// Pure helpers for the logged-in Home live view (Dec 18, his ask):
//   homeMovers - "Top Live Breakouts / Movers": the Breakout Radar rows
//                first, then filled up to n with the biggest NIFTY 50 moves
//                (tag Top Gainer / Top Loser). Data only, no calls.
//   pulseLines - "AI Market Pulse": 3 short data lines built from the live
//                values the app already has: NIFTY vs its CPR, FII / DII
//                net cash flow, and PCR with max pain. Data-only wording
//                (no Bullish / Bearish, no buy / sell). Missing -> null.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
function n2(v, d){ return isNum(v) ? v.toLocaleString("en-IN", { minimumFractionDigits:d, maximumFractionDigits:d }) : "--"; }
function pct(v){ return isNum(v) ? (v > 0 ? "+" : "") + v.toFixed(2) + "%" : null; }

export function homeMovers(scan, n){
  var max = n || 5;
  var out = radarRows(scan, max);
  if(out.length >= max) return out;
  var seen = {};
  out.forEach(function(r){ seen[r.sym] = true; });
  var rest = ((scan && scan.rows) || []).filter(function(r){ return r && r.sym && !seen[r.sym] && isNum(r.chgPct); });
  rest.sort(function(a, b){ return Math.abs(b.chgPct) - Math.abs(a.chgPct); });
  rest.slice(0, max - out.length).forEach(function(r){
    out.push({ sym:r.sym, ltp:isNum(r.ltp) ? r.ltp : null, chgPct:r.chgPct, volRatio:isNum(r.volRatio) ? r.volRatio : null,
      dir:r.chgPct < 0 ? "down" : "up", rank:2, reasons:[{ k:r.chgPct < 0 ? "loser" : "gainer" }] });
  });
  return out;
}

// NIFTY index row from /api/scanner-data levels (sym "NIFTY", type "index").
function niftyLevel(levels){
  var hit = null;
  (levels || []).forEach(function(lv){
    if(!hit && lv && lv.type == "index" && lv.sym == "NIFTY") hit = lv;
  });
  return hit;
}

// q: mm.data.indices.NIFTY ({ltp, chgPct}); levels: scan.levels;
// fd: useFiiDii() store; s: option chain summary.
export function pulseLines(q, levels, fd, s){
  var out = [];
  // 1 NIFTY and where it sits against today's CPR (prior-day levels).
  var ltp = q && isNum(q.ltp) ? q.ltp : null;
  var line1 = null;
  if(ltp != null){
    line1 = "NIFTY " + n2(ltp, 2) + (pct(q.chgPct) ? " (" + pct(q.chgPct) + ")" : "");
    var lv = niftyLevel(levels);
    var k = lv ? calcCpr(lv.prevHigh, lv.prevLow, lv.prevClose) : null;
    if(k){
      if(ltp > k.tc) line1 += " | Above CPR " + n2(k.tc, 0);
      else if(ltp < k.bc) line1 += " | Below CPR " + n2(k.bc, 0);
      else line1 += " | Inside CPR " + n2(k.bc, 0) + "-" + n2(k.tc, 0);
    }
  }
  out.push({ id:"nifty", label:"NIFTY", text:line1 });
  // 2 FII / DII net cash flow (Rs crore, NSE daily report).
  var line2 = null;
  if(fd && fd.state == "live" && fd.data){
    var fii = fd.data.fii && isNum(fd.data.fii.net) ? fd.data.fii.net : null;
    var dii = fd.data.dii && isNum(fd.data.dii.net) ? fd.data.dii.net : null;
    if(fii != null || dii != null){
      line2 = "FII " + fmtCr(fii, true) + " cr | DII " + fmtCr(dii, true) + " cr" + (fd.data.date ? " (" + fd.data.date + ")" : "");
    }
  }
  out.push({ id:"flow", label:"FII / DII", text:line2 });
  // 3 PCR and max pain, Data Only.
  var line3 = null;
  if(s && isNum(s.pcr)){
    line3 = "PCR " + s.pcr.toFixed(2) + (isNum(s.maxPain) ? " | Max Pain " + n2(s.maxPain, 0) : "") + " | Data Only";
  }
  out.push({ id:"pcr", label:"PCR", text:line3 });
  return out;
}

// Dec 18 (round 5): the same live values as 3 short cells for the compact
// "AI Market Pulse" strip: NIFTY vs CPR, FII / DII net, PCR. Data only.
// Each cell: { id, label, value, sub, subs, tone } - value null -> Data unavailable.
// Dec 21 (his ask): short labels "NIFTY BIAS", "FII / DII", "PCR" and short
// lines (subs, one short fact per line) so "-9,429.60 cr" and "-0.65%" are
// never cut with "..." on a phone. sub = subs joined, kept for older callers.
// tone: "up" / "down" / null (colour of the value only, not a call).
// opts.pcrLastSession: the PCR is the last closed session's (market closed).
export function pulseStrip(q, levels, fd, s, opts){
  var out = [];
  var ltp = q && isNum(q.ltp) ? q.ltp : null;
  var nSubs = [];
  if(ltp != null){
    if(pct(q.chgPct)) nSubs.push(pct(q.chgPct));
    var lv = niftyLevel(levels);
    var k = lv ? calcCpr(lv.prevHigh, lv.prevLow, lv.prevClose) : null;
    if(k){
      if(ltp > k.tc) nSubs.push("Above CPR");
      else if(ltp < k.bc) nSubs.push("Below CPR");
      else nSubs.push("Inside CPR");
    }
  }
  out.push(cell("nifty", "NIFTY BIAS", ltp != null ? n2(ltp, 2) : null, nSubs,
    q && isNum(q.chgPct) ? (q.chgPct > 0 ? "up" : (q.chgPct < 0 ? "down" : null)) : null));
  var fii = null, dii = null;
  if(fd && fd.state == "live" && fd.data){
    fii = fd.data.fii && isNum(fd.data.fii.net) ? fd.data.fii.net : null;
    dii = fd.data.dii && isNum(fd.data.dii.net) ? fd.data.dii.net : null;
  }
  out.push(cell("flow", "FII / DII", fii != null ? "FII " + fmtCr(fii, true) + " cr" : null,
    dii != null ? ["DII " + fmtCr(dii, true) + " cr"] : [], fii != null ? (fii > 0 ? "up" : (fii < 0 ? "down" : null)) : null));
  var pSubs = s && isNum(s.pcr) ? (opts && opts.pcrLastSession ? ["Last session", "Data Only"] : ["Data Only"]) : [];
  out.push(cell("pcr", "PCR", s && isNum(s.pcr) ? s.pcr.toFixed(2) : null, pSubs, null));
  return out;
}

function cell(id, label, value, subs, tone){
  return { id:id, label:label, value:value, subs:subs, sub:subs.length ? subs.join(" | ") : null, tone:tone };
}
