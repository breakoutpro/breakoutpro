// BreakoutPro - screens/moodPageModel.js
// Dec 29 (his ask): the top of the Market Mood page - the score, then one short line per reason
// (VIX, Market Breadth, FII, Sectors, BANKNIFTY), each green or red, then one line on what would
// change the mood. Only real inputs; a reason with no data is left out.
// Pure functions, no React. Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
function signed(v, d){ return (v > 0 ? "+" : "") + v.toFixed(d); }
function crore(v){ return "\u20b9" + (v > 0 ? "+" : "") + Math.round(v).toLocaleString("en-IN") + " Cr"; }
function sgn(v){ return v > 0 ? "up" : (v < 0 ? "down" : "flat"); }

// in: { indices:{VIX, NIFTY, BANKNIFTY}, breadth:{adv, dec, total}, fii:{net, date}, sectors:[{name, chgPct}] }
// out: [{ key, name, value, note, tone:"up"|"down"|"flat" }] - tone is what it does to the mood.
export function moodFactors(inp){
  var x = inp || {}, idx = x.indices || {}, out = [];
  var vix = idx.VIX;
  if(vix && isNum(vix.ltp)){
    var vc = isNum(vix.chgPct) ? vix.chgPct : 0;
    var vt = vc < 0 ? "up" : (vc > 0 ? "down" : (vix.ltp < 14 ? "up" : (vix.ltp >= 18 ? "down" : "flat")));
    out.push({ key:"vix", name:"VIX", value:vix.ltp.toFixed(2) + (isNum(vix.chgPct) ? " (" + signed(vix.chgPct, 2) + "%)" : ""), tone:vt,
      note:vc > 0 ? "Fear is rising" : (vc < 0 ? "Fear is easing" : (vix.ltp < 14 ? "Fear is low" : (vix.ltp >= 18 ? "Fear is high" : "Fear is steady"))) });
  }
  var b = x.breadth;
  if(b && isNum(b.adv) && isNum(b.dec) && (b.adv + b.dec) > 0){
    out.push({ key:"breadth", name:"Market Breadth", value:b.adv + " up / " + b.dec + " down", tone:b.adv > b.dec ? "up" : (b.adv < b.dec ? "down" : "flat"),
      note:(b.adv > b.dec ? "More stocks rising" : (b.adv < b.dec ? "More stocks falling" : "Even split")) + (isNum(b.total) ? " (NIFTY 50, " + b.total + " stocks)" : "") });
  }
  var f = x.fii;
  if(f && isNum(f.net)){
    out.push({ key:"fii", name:"FII", value:crore(f.net) + (f.date ? " (" + f.date + ")" : ""), tone:sgn(f.net),
      note:f.net > 0 ? "FII bought" : (f.net < 0 ? "FII sold" : "FII flat") });
  }
  var secs = (x.sectors || []).filter(function(s){ return s && isNum(s.chgPct); });
  if(secs.length){
    var up = secs.filter(function(s){ return s.chgPct > 0; }).length, dn = secs.filter(function(s){ return s.chgPct < 0; }).length;
    var best = secs.slice().sort(function(a, c){ return c.chgPct - a.chgPct; });
    out.push({ key:"sectors", name:"Sectors", value:up + " of " + secs.length + " up", tone:up > dn ? "up" : (dn > up ? "down" : "flat"),
      note:"Best " + best[0].name + " " + signed(best[0].chgPct, 2) + "%, weakest " + best[best.length - 1].name + " " + signed(best[best.length - 1].chgPct, 2) + "%" });
  }
  var bn = idx.BANKNIFTY, n = idx.NIFTY;
  if(bn && isNum(bn.chgPct)){
    var vsN = n && isNum(n.chgPct) ? (bn.chgPct < n.chgPct ? ", weaker than NIFTY" : (bn.chgPct > n.chgPct ? ", stronger than NIFTY" : "")) : "";
    out.push({ key:"bank", name:"BANKNIFTY", value:signed(bn.chgPct, 2) + "%", tone:sgn(bn.chgPct),
      note:(bn.chgPct > 0 ? "Banks up" : (bn.chgPct < 0 ? "Banks down" : "Banks flat")) + vsN });
  }
  return out;
}

var BETTER = { vix:"VIX falls", breadth:"more stocks rise than fall", fii:"FII turn buyers", sectors:"more sectors turn green", bank:"BANKNIFTY turns up" };
var WORSE = { vix:"VIX rises", breadth:"more stocks fall than rise", fii:"FII turn sellers", sectors:"more sectors turn red", bank:"BANKNIFTY turns down" };
function joinAnd(a){ return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }

// One line: what would change the mood, from the reasons that hold it where it is.
export function moodChangeLine(score, factors){
  if(!isNum(score) || !factors || !factors.length) return null;
  if(score <= 60){
    var bad = factors.filter(function(f){ return f.tone == "down"; }).slice(0, 3).map(function(f){ return BETTER[f.key]; });
    return bad.length ? "Mood gets better if " + joinAnd(bad) + "." : null;
  }
  var good = factors.filter(function(f){ return f.tone == "up"; }).slice(0, 3).map(function(f){ return WORSE[f.key]; });
  return good.length ? "Mood gets weaker if " + joinAnd(good) + "." : null;
}
