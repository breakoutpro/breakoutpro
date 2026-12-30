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
    note:vix.chgPct > 0 ? "Fear is rising: pressure on stocks" : (vix.chgPct < 0 ? "Fear is easing: supports buying" : "Fear is steady"), dir:sgn(vix.chgPct), impact:Math.abs(vix.chgPct) * 0.5 });
  var b = x.breadth;
  if(b && isNum(b.adv) && isNum(b.dec) && (b.adv + b.dec) > 0){
    var tot = isNum(b.total) && b.total > 0 ? b.total : b.adv + b.dec;
    add({ key:"breadth", name:"Breadth", value:b.adv + " \u25b2 / " + b.dec + " \u25bc", pct:"", dir:b.adv > b.dec ? "up" : (b.adv < b.dec ? "down" : "flat"), tone:b.adv > b.dec ? "up" : (b.adv < b.dec ? "down" : "flat"),
      note:b.adv > b.dec ? "Most of the 50 large caps are rising" : (b.adv < b.dec ? "Most of the 50 large caps are falling" : "Rising and falling stocks even"), impact:Math.abs(b.adv - b.dec) / tot * 3 });
  }
  var f = x.fii;
  if(f && isNum(f.net)) add({ key:"fii", name:"FII", value:crore(f.net), pct:f.date ? "(" + f.date + ")" : "", tone:sgn(f.net),
    note:f.net > 0 ? "Foreign funds bought: support" : (f.net < 0 ? "Foreign funds sold: pressure" : "Foreign funds flat"), dir:sgn(f.net), impact:Math.abs(f.net) / 1500 });
  var bn = idx.BANKNIFTY;
  if(bn && isNum(bn.chgPct)) add({ key:"bank", name:"BANKNIFTY", value:isNum(bn.ltp) ? lvl(bn.ltp) : "", pct:pct(bn.chgPct), tone:sgn(bn.chgPct),
    note:bn.chgPct > 0 ? "Banks up: they carry the index" : (bn.chgPct < 0 ? "Banks down: they drag the index" : "Banks flat"), dir:sgn(bn.chgPct), impact:Math.abs(bn.chgPct) * 1.5 });
  var secs = (x.sectors || []).filter(function(s){ return s && isNum(s.chgPct); });
  if(secs.length){
    var up = secs.filter(function(s){ return s.chgPct > 0; }).length, dn = secs.filter(function(s){ return s.chgPct < 0; }).length;
    add({ key:"sectors", name:"Sectors", value:up + " \u25b2 / " + dn + " \u25bc", pct:"", tone:up > dn ? "up" : (dn > up ? "down" : "flat"), dir:up > dn ? "up" : (dn > up ? "down" : "flat"),
      note:up > dn ? "Buying is spread across sectors" : (dn > up ? "Most sectors are falling" : "Sectors are split"), impact:Math.abs(up - dn) / secs.length * 2 });
  }
  var g = x.global || [];
  var crude = byName(g, "Crude Oil (WTI)");
  if(crude && isNum(crude.chgPct)) add({ key:"crude", name:"Crude Oil", value:"$" + crude.ltp.toFixed(2), pct:pct(crude.chgPct), time:istTime(crude.ts), tone:crude.chgPct > 0 ? "down" : (crude.chgPct < 0 ? "up" : "flat"),
    note:crude.chgPct > 0 ? "Crude up: bad for India (costlier oil)" : (crude.chgPct < 0 ? "Crude down: good for India (cheaper oil)" : "Crude flat"), dir:sgn(crude.chgPct), chg:crude.chgPct, impact:Math.abs(crude.chgPct) });
  var dxy = byName(g, "Dollar Index");
  if(dxy && isNum(dxy.chgPct)) add({ key:"dollar", name:"Dollar Index", value:dxy.ltp.toFixed(2), pct:pct(dxy.chgPct), time:istTime(dxy.ts), tone:dxy.chgPct > 0 ? "down" : (dxy.chgPct < 0 ? "up" : "flat"),
    note:dxy.chgPct > 0 ? "Dollar up: bad for FII flows" : (dxy.chgPct < 0 ? "Dollar down: good for FII flows" : "Dollar flat"), dir:sgn(dxy.chgPct), chg:dxy.chgPct, impact:Math.abs(dxy.chgPct) * 3 });
  var fx = x.usdinr;
  if(fx && isNum(fx.ltp) && isNum(fx.chgPct)) add({ key:"usdinr", name:"USD/INR", value:fx.ltp.toFixed(2), pct:pct(fx.chgPct), time:istTime(fx.ts), tone:fx.chgPct > 0 ? "down" : (fx.chgPct < 0 ? "up" : "flat"),
    note:fx.chgPct > 0 ? "Rupee weaker: pressure on FII flows" : (fx.chgPct < 0 ? "Rupee stronger: supports FII flows" : "Rupee flat"), dir:sgn(fx.chgPct), impact:Math.abs(fx.chgPct) * 4 });
  var asia = ["Nikkei 225", "Hang Seng"].map(function(n){ return byName(g, n); }).filter(function(q){ return q && isNum(q.chgPct); });
  var us = ["Dow Jones", "Nasdaq"].map(function(n){ return byName(g, n); }).filter(function(q){ return q && isNum(q.chgPct); });
  var avg = function(a){ return a.length ? a.reduce(function(s, q){ return s + q.chgPct; }, 0) / a.length : null; };
  var aA = avg(asia), aU = avg(us);
  if(aA != null || aU != null){
    var all = asia.concat(us), aAll = avg(all);
    var parts = [];
    if(aA != null) parts.push("Asia " + pct(aA));
    if(aU != null) parts.push("US " + pct(aU));
    add({ key:"global", name:"Global", value:parts.join(", "), pct:"", tone:aAll > 0 ? "up" : (aAll < 0 ? "down" : "flat"),
      note:aAll > 0 ? "World markets up: positive cue" : (aAll < 0 ? "World markets down: negative cue" : "World markets flat"), dir:sgn(aAll), impact:Math.abs(aAll) * 1.2 });
  }
  return rows.sort(function(a, c){ return c.impact - a.impact; });
}

// 3. News impact: the newest market headlines, tagged. The effect line says "pressure" - a
// headline can add pressure, it does not prove why the market moved.
// Dec 30 (his fix): always up to 3 (driver tags first, then the newest results / IPO / stock
// news), and a headline whose direction goes against the data on the page is left out (FII
// bought today -> no "FII selling" headline; crude down -> no "crude jumps" headline).
var NEWS_TAGS = [
  { tag:"Crude", rx:/\b(crude|oil prices?|brent|opec)\b/i, line:"Oil price moves can put pressure on Indian stocks." },
  { tag:"RBI", rx:/\b(rbi|repo rate|monetary policy|reserve bank)\b/i, line:"Rate news can put pressure on banks and rate-sensitive stocks." },
  { tag:"FII", rx:/\b(fiis?|fpis?|foreign (portfolio )?investors?|foreign (fund )?(inflows?|outflows?))\b/i, line:"Foreign fund flows can put pressure on the index." },
  { tag:"Dollar", rx:/\b(dollar|rupee|forex|currency)\b/i, line:"Currency moves can put pressure on foreign fund flows." },
  { tag:"Global", rx:/\b(fed|wall street|us markets?|global markets?|asian markets?|china|tariffs?|nasdaq|dow jones)\b/i, line:"World market cues can put pressure on today's mood." }
];
// Dec 30 (his ask, final): market news only. A headline about one company (its share price,
// results, IPO, "stocks to buy") is left out even when it mentions oil or FII; a headline about
// the whole market (Sensex, Nifty, Dalal Street, market outlook) gets the tag "Market".
var MARKET_TAG = { tag:"Market", line:"Market-wide news can add pressure on today's mood.", rx:/\b(sensex|nifty|stock markets?|share markets?|dalal street|indian (equities|markets?)|benchmark (indices|index)|equity markets?|market (outlook|today|wrap|close|opening|crash|rally|holiday))\b/i };
var ONE_STOCK = /\b(share price|52-week|lower circuit|upper circuit|do you own|newly listed|listings?|buyback|stake|(stocks?|shares?) (of|skyrockets?|jumps?|surges?|falls?|rises?|slumps?|soars?|rall(y|ies)|down|up|hits?|gains?|tanks?|zooms?|crash(es)?|plunges?)|stocks? to (buy|watch|sell)|to buy\b|target price|buy or sell|ipo|q[1-4] (results?|earnings)|results? (today|preview)|multibagger|stock picks?|stock recommendations?|top gainers|top losers|block deal|bulk deal|dividend|bonus issue|stock split|qip|order win|bags order)/i;

var UP_WORDS = /\b(rise|rises|rising|rose|jump|jumps|jumped|surge|surges|surged|gain|gains|gained|rally|rallies|climb|climbs|soar|soars|buy|buys|buying|bought|inflows?|strengthens?|firm)\b/i;
var DOWN_WORDS = /\b(fall|falls|falling|fell|drop|drops|dropped|slip|slips|slipped|slide|slides|plunge|plunges|decline|declines|tumble|tumbles|sell|sells|selling|sold|outflows?|weakens?|weak)\b/i;
function headlineDir(text){
  var u = UP_WORDS.test(text), d = DOWN_WORDS.test(text);
  return u && !d ? 1 : (d && !u ? -1 : 0);
}
// ctx: { fiiNet, crudeChg, dxyChg, usdinrChg } - the numbers the page shows.
function goesAgainst(tag, text, ctx){
  var x = ctx || {}, dir = headlineDir(text), data = 0;
  if(!dir) return false;
  if(tag == "FII") data = isNum(x.fiiNet) ? Math.sign(x.fiiNet) : 0;
  else if(tag == "Crude") data = isNum(x.crudeChg) ? Math.sign(x.crudeChg) : 0;
  else if(tag == "Dollar") data = /\brupee\b/i.test(text) ? (isNum(x.usdinrChg) ? -Math.sign(x.usdinrChg) : 0) : (isNum(x.dxyChg) ? Math.sign(x.dxyChg) : 0);
  return data != 0 && dir == -data;
}
export function newsImpact(items, max, ctx){
  var n = max || 3, out = [], used = {};
  var tags = NEWS_TAGS.concat([MARKET_TAG]);
  var pick = function(tags, n0){
    (items || []).forEach(function(it, i){
      if(out.length >= n || used[i] || !it || !it.title) return;
      var text = it.title + " " + (it.summary || "");
      if(ONE_STOCK.test(it.title)){ used[i] = 1; return; }
      for(var k = 0; k < tags.length; k++){
        if(tags[k].rx.test(tags[k].tag == "Market" ? it.title : text)){
          if(goesAgainst(tags[k].tag, text, ctx)){ used[i] = 1; return; }
          used[i] = 1; out.push({ tag:tags[k].tag, line:tags[k].line, n:it }); return;
        }
      }
    });
  };
  pick(tags);
  return out;
}

// 4. Key levels today: the daily support / resistance around the live price. There is no verified
// intraday feed for this, so the card says "daily levels" and gives no minute timing.
// Dec 30 (his fix): a price outside the levels is told plainly - "84 pts below the lower level",
// never a negative "below" - and the case it set off is named.
export function nextLevels(price, tech){
  if(!isNum(price) || !tech || !isNum(tech.support) || !isNum(tech.resistance) || tech.resistance <= tech.support) return null;
  var up = tech.resistance, down = tech.support;
  var state = price > up ? "above" : (price < down ? "below" : "inside");
  var pos = Math.max(0, Math.min(100, Math.round((price - down) / (up - down) * 100)));
  var out = { price:price, up:up, down:down, state:state, pos:pos,
    upPts:Math.round(Math.abs(up - price)), downPts:Math.round(Math.abs(price - down)) };
  if(state == "below"){
    out.upText = out.upPts + " pts away";
    out.downText = out.downPts + " pts below lower level";
    out.badge = "Down case triggered";
    out.line = "NIFTY is " + out.downPts + " pts below the lower level " + lvl(down) + ". A daily close back above " + lvl(down) + " ends the down case.";
  } else if(state == "above"){
    out.upText = out.upPts + " pts above upper level";
    out.downText = out.downPts + " pts away";
    out.badge = "Up case triggered";
    out.line = "NIFTY is " + out.upPts + " pts above the upper level " + lvl(up) + ". A daily close back below " + lvl(up) + " ends the up case.";
  } else {
    out.upText = out.upPts + " pts above";
    out.downText = out.downPts + " pts below";
    out.badge = null;
    out.line = "Above " + lvl(up) + ": the up case starts. Below " + lvl(down) + ": the down case starts.";
  }
  return out;
}

// Dec 30 (his fix): how the reasons are shown.
//  - Dollar Index, USD/INR and Global are always in the rows shown (never only behind "Show all");
//    with no data the row says so.
//  - The top 5 other reasons by size of move join them.
//  - When the market is falling the negative reasons come first and the positive ones sit under
//    "Support"; when it is rising the positive ones come first and the negative ones sit under
//    "Pressure".
var ALWAYS = [["dollar", "Dollar Index"], ["usdinr", "USD/INR"], ["global", "Global"]];
export function reasonsView(rows, niftyChgPct){
  var list = (rows || []).slice();
  ALWAYS.forEach(function(a){
    if(!list.some(function(r){ return r.key == a[0]; })) list.push({ key:a[0], name:a[1], value:"", pct:"", tone:"flat", dir:"flat", note:"Data not available at the moment", impact:-1, missing:true });
  });
  var isAlways = function(r){ return ALWAYS.some(function(a){ return a[0] == r.key; }); };
  var dir = isNum(niftyChgPct) ? (niftyChgPct < 0 ? -1 : (niftyChgPct > 0 ? 1 : 0)) : 0;
  var lead = dir < 0 ? "down" : (dir > 0 ? "up" : null);
  var against = dir < 0 ? "up" : (dir > 0 ? "down" : null);
  var rank = function(r){ return r.missing ? 3 : (lead && r.tone == lead ? 0 : (r.tone == "flat" ? 1 : 2)); };
  var byRank = function(a, b){ return rank(a) - rank(b) || b.impact - a.impact; };
  // cap(rows, n): the always-shown rows stay; the other slots go to the biggest moves.
  var cap = function(rs, n){
    var keep = rs.filter(isAlways), rest = rs.filter(function(r){ return !isAlways(r); }).sort(function(a, b){ return b.impact - a.impact; });
    var room = Math.max(0, n - keep.length);
    return { shown:rest.slice(0, room).concat(keep), left:rest.slice(room) };
  };
  var mainAll = list.filter(function(r){ return !against || r.tone != against; });
  var otherAll = against ? list.filter(function(r){ return r.tone == against; }) : [];
  var m = cap(mainAll, 5), o = cap(otherAll, 3);
  return { main:m.shown.sort(byRank), other:o.shown.sort(function(a, b){ return b.impact - a.impact; }), otherTitle:dir < 0 ? "Support" : "Pressure",
    otherKey:dir < 0 ? "support" : "pressure", more:m.left.concat(o.left) };
}

// Dec 30 (his ask, final): the verdict as keys for the page language - today's state with the
// daily trend, and the level that can turn the trend.
export function verdictKeys(score, trend, tech){
  if(!isNum(score) || !trend) return null;
  var today = score > 60 ? "strong" : (score <= 40 ? "weak" : "mixed");
  var tk = trend.key == "up" ? "up" : (trend.key == "weak" ? "weak" : "side");
  var e = tech && isNum(tech.ema21) ? lvl(tech.ema21) : null;
  return { key:"v_" + today + "_" + tk, turn:e ? (tk == "weak" ? "v_turn_up" : (tk == "up" ? "v_turn_down" : "v_avg")) : null, e:e };
}
