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

// ---------------------------------------------------------------------------------------------
// Dec 30 (his ask): the Market Mood page order - 1 verdict, 2 top reasons, 3 news impact,
// 4 next levels, 5 sectors + breadth. Same data the page already loads; nothing invented.

// 1. Verdict: today's mood (score) next to the daily trend (EMA 9 / 21 on daily candles), told
// apart, with one line on the level that would change the trend.
// tech: DirectionEngine's NIFTY daily structure { bull, bear, ema21, close }.
export function dailyTrend(tech){
  if(!tech || !isNum(tech.ema21)) return null;
  if(tech.bull) return { key:"up", word:"Up", tone:"up" };
  if(tech.bear) return { key:"weak", word:"Weak", tone:"down" };
  return { key:"side", word:"Sideways", tone:"flat" };
}
function lvl(v){ return Math.round(v).toLocaleString("en-IN"); }
export function verdictLine(score, trend, tech){
  if(!isNum(score) || !trend) return null;
  var strong = score > 60, weak = score <= 40;
  var today = strong ? "Today the market is strong" : (weak ? "Today the market is weak" : "Today the market is mixed");
  var e = tech && isNum(tech.ema21) ? lvl(tech.ema21) : null;
  if(trend.key == "weak"){
    return today + (strong ? ", but the daily trend is still weak." : " and the daily trend is weak too.") + (e ? " A daily close above " + e + " (21-day average) can turn the trend up." : "");
  }
  if(trend.key == "up"){
    return today + (weak ? ", but the daily trend is still up." : " and the daily trend is up.") + (e ? " A daily close below " + e + " (21-day average) can turn the trend down." : "");
  }
  return today + "; the daily trend is sideways." + (e ? " The 21-day average is at " + e + "." : "");
}

// 2. Reasons, biggest impact first. impact is a plain size-of-move score so rows can be ordered:
// it is a heuristic, not a measured contribution. tone = what it does to Indian stocks.
function istTime(ts){
  if(!isNum(ts)) return null;
  var d = new Date(ts + 19800000), h = d.getUTCHours(), m = d.getUTCMinutes();
  return (h % 12 || 12) + ":" + (m < 10 ? "0" : "") + m + (h < 12 ? " am" : " pm");
}
function pct(v){ return isNum(v) ? signed(v, 2) + "%" : ""; }
function byName(items, name){ for(var i = 0; i < (items || []).length; i++){ if(items[i] && items[i].name == name) return items[i]; } return null; }
export function moodReasonsRanked(inp){
  var x = inp || {}, idx = x.indices || {}, rows = [];
  var add = function(r){ if(r && isFinite(r.impact)) rows.push(r); };
  var vix = idx.VIX;
  if(vix && isNum(vix.ltp) && isNum(vix.chgPct)) add({ key:"vix", name:"VIX", value:vix.ltp.toFixed(2), pct:pct(vix.chgPct), tone:vix.chgPct > 0 ? "down" : (vix.chgPct < 0 ? "up" : "flat"),
    note:vix.chgPct > 0 ? "Fear is rising: pressure on stocks" : (vix.chgPct < 0 ? "Fear is easing: supports buying" : "Fear is steady"), impact:Math.abs(vix.chgPct) * 0.5 });
  var b = x.breadth;
  if(b && isNum(b.adv) && isNum(b.dec) && (b.adv + b.dec) > 0){
    var tot = isNum(b.total) && b.total > 0 ? b.total : b.adv + b.dec;
    add({ key:"breadth", name:"Breadth", value:b.adv + " up / " + b.dec + " down", pct:"", tone:b.adv > b.dec ? "up" : (b.adv < b.dec ? "down" : "flat"),
      note:b.adv > b.dec ? "Most of the 50 large caps are rising" : (b.adv < b.dec ? "Most of the 50 large caps are falling" : "Rising and falling stocks even"), impact:Math.abs(b.adv - b.dec) / tot * 3 });
  }
  var f = x.fii;
  if(f && isNum(f.net)) add({ key:"fii", name:"FII", value:crore(f.net), pct:f.date ? "(" + f.date + ")" : "", tone:sgn(f.net),
    note:f.net > 0 ? "Foreign funds bought: support" : (f.net < 0 ? "Foreign funds sold: pressure" : "Foreign funds flat"), impact:Math.abs(f.net) / 1500 });
  var bn = idx.BANKNIFTY;
  if(bn && isNum(bn.chgPct)) add({ key:"bank", name:"BANKNIFTY", value:isNum(bn.ltp) ? lvl(bn.ltp) : "", pct:pct(bn.chgPct), tone:sgn(bn.chgPct),
    note:bn.chgPct > 0 ? "Banks up: they carry the index" : (bn.chgPct < 0 ? "Banks down: they drag the index" : "Banks flat"), impact:Math.abs(bn.chgPct) * 1.5 });
  var secs = (x.sectors || []).filter(function(s){ return s && isNum(s.chgPct); });
  if(secs.length){
    var up = secs.filter(function(s){ return s.chgPct > 0; }).length, dn = secs.filter(function(s){ return s.chgPct < 0; }).length;
    add({ key:"sectors", name:"Sectors", value:up + " of " + secs.length + " up", pct:"", tone:up > dn ? "up" : (dn > up ? "down" : "flat"),
      note:up > dn ? "Buying is spread across sectors" : (dn > up ? "Most sectors are falling" : "Sectors are split"), impact:Math.abs(up - dn) / secs.length * 2 });
  }
  var g = x.global || [];
  var crude = byName(g, "Crude Oil (WTI)");
  if(crude && isNum(crude.chgPct)) add({ key:"crude", name:"Crude Oil", value:"$" + crude.ltp.toFixed(2), pct:pct(crude.chgPct), time:istTime(crude.ts), tone:crude.chgPct > 0 ? "down" : (crude.chgPct < 0 ? "up" : "flat"),
    note:crude.chgPct > 0 ? "Crude up: bad for India (costlier oil)" : (crude.chgPct < 0 ? "Crude down: good for India (cheaper oil)" : "Crude flat"), impact:Math.abs(crude.chgPct) });
  var dxy = byName(g, "Dollar Index");
  if(dxy && isNum(dxy.chgPct)) add({ key:"dollar", name:"Dollar Index", value:dxy.ltp.toFixed(2), pct:pct(dxy.chgPct), time:istTime(dxy.ts), tone:dxy.chgPct > 0 ? "down" : (dxy.chgPct < 0 ? "up" : "flat"),
    note:dxy.chgPct > 0 ? "Dollar up: bad for FII flows" : (dxy.chgPct < 0 ? "Dollar down: good for FII flows" : "Dollar flat"), impact:Math.abs(dxy.chgPct) * 3 });
  var fx = x.usdinr;
  if(fx && isNum(fx.ltp) && isNum(fx.chgPct)) add({ key:"usdinr", name:"USD/INR", value:fx.ltp.toFixed(2), pct:pct(fx.chgPct), time:istTime(fx.ts), tone:fx.chgPct > 0 ? "down" : (fx.chgPct < 0 ? "up" : "flat"),
    note:fx.chgPct > 0 ? "Rupee weaker: pressure on FII flows" : (fx.chgPct < 0 ? "Rupee stronger: supports FII flows" : "Rupee flat"), impact:Math.abs(fx.chgPct) * 4 });
  var asia = ["Nikkei 225", "Hang Seng"].map(function(n){ return byName(g, n); }).filter(function(q){ return q && isNum(q.chgPct); });
  var us = ["Dow Jones", "Nasdaq"].map(function(n){ return byName(g, n); }).filter(function(q){ return q && isNum(q.chgPct); });
  var avg = function(a){ return a.length ? a.reduce(function(s, q){ return s + q.chgPct; }, 0) / a.length : null; };
  var aA = avg(asia), aU = avg(us);
  if(aA != null || aU != null){
    var all = asia.concat(us), aAll = avg(all);
    var parts = [];
    if(aA != null) parts.push("Asia " + pct(aA));
    if(aU != null) parts.push("US " + pct(aU) + " (last close)");
    add({ key:"global", name:"Global", value:parts.join(", "), pct:"", tone:aAll > 0 ? "up" : (aAll < 0 ? "down" : "flat"),
      note:aAll > 0 ? "World markets up: positive cue" : (aAll < 0 ? "World markets down: negative cue" : "World markets flat"), impact:Math.abs(aAll) * 1.2 });
  }
  return rows.sort(function(a, c){ return c.impact - a.impact; });
}

// 3. News impact: the newest market headlines that name a market driver, tagged. The effect line
// says "pressure" - a headline can add pressure, it does not prove why the market moved.
var NEWS_TAGS = [
  { tag:"Crude", rx:/\b(crude|oil prices?|brent|opec)\b/i, line:"Oil price moves can put pressure on Indian stocks." },
  { tag:"RBI", rx:/\b(rbi|repo rate|monetary policy|reserve bank)\b/i, line:"Rate news can put pressure on banks and rate-sensitive stocks." },
  { tag:"FII", rx:/\b(fiis?|fpis?|foreign (portfolio )?investors?|foreign (fund )?(inflows?|outflows?))\b/i, line:"Foreign fund flows can put pressure on the index." },
  { tag:"Dollar", rx:/\b(dollar|rupee|forex|currency)\b/i, line:"Currency moves can put pressure on foreign fund flows." },
  { tag:"Global", rx:/\b(fed|wall street|us markets?|global markets?|asian markets?|china|tariffs?|nasdaq|dow jones)\b/i, line:"World market cues can put pressure on today's mood." }
];
export function newsImpact(items, max){
  var out = [];
  (items || []).forEach(function(n){
    if(out.length >= (max || 3) || !n || !n.title) return;
    var text = n.title + " " + (n.summary || "");
    for(var i = 0; i < NEWS_TAGS.length; i++){
      if(NEWS_TAGS[i].rx.test(text)){ out.push({ tag:NEWS_TAGS[i].tag, line:NEWS_TAGS[i].line, n:n }); return; }
    }
  });
  return out;
}

// 4. Next levels: the daily support / resistance around the live price. There is no verified
// intraday feed for this, so the card says "daily levels" and gives no minute timing.
export function nextLevels(price, tech){
  if(!isNum(price) || !tech || !isNum(tech.support) || !isNum(tech.resistance) || tech.resistance <= tech.support) return null;
  var pos = Math.max(0, Math.min(100, Math.round((price - tech.support) / (tech.resistance - tech.support) * 100)));
  return { price:price, up:tech.resistance, down:tech.support, upPts:Math.round(tech.resistance - price), downPts:Math.round(price - tech.support), pos:pos,
    line:"Above " + lvl(tech.resistance) + ": the up case starts. Below " + lvl(tech.support) + ": the down case starts." };
}
