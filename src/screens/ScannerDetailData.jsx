// BreakoutPro - ScannerDetailData.jsx
// Scanner detail pages: educational text per scanner (DETAILS) plus
// liveScanResults(), which reads matches from the shared scanner store
// (/api/scanner-data: NIFTY 50 daily candles). A scanner with no live
// source returns null and the page says "Data unavailable".
// No stored prices, metrics, news or performance figures.
// Rules: no backtick, no triple-equals, ASCII.

function isNum(v){ return typeof v=="number" && isFinite(v); }
function row(x){ return { sym:x.sym, ltp:x.ltp, chgPct:isNum(x.chgPct)?x.chgPct:null, volRatio:isNum(x.volRatio)?x.volRatio:null, rsi14:isNum(x.rsi14)?x.rsi14:null }; }
function tagged(scan, tag){ return (scan.rows || []).filter(function(r){ return r.tags && r.tags.indexOf(tag)>=0; }).map(row); }

// Scanners with a live source in the shared scanner store. Others return null.
var LIVE = {
  breakout:function(scan){ return tagged(scan, "breakout"); },
  breakdown:function(scan){ return tagged(scan, "breakdown"); },
  volspike:function(scan){ return tagged(scan, "volspike"); },
  rsi:function(scan){ return (scan.movers || []).filter(function(m){ return isNum(m.rsi14) && (m.rsi14>=70 || m.rsi14<=30); }).map(row); },
  breadth:function(scan){ return (scan.movers || []).map(row); }
};

export function liveScanResults(id, scan){
  var f = LIVE[id];
  if(!f || !scan || scan.state!="ok") return null;
  return f(scan).sort(function(a,b){ return Math.abs(b.chgPct||0) - Math.abs(a.chgPct||0); });
}

export function hasLiveSource(id){ return !!LIVE[id]; }

export function getScannerDetail(id){
  var base=DETAILS[id]||DETAILS._default;
  return {
    title:base.title, summary:base.summary, ai:base.ai, copilot:base.copilot,
    learn:base.learn, similar:base.similar||[]
  };
}

var DETAILS = {
  _default:{ title:"Scanner",
    summary:"This scanner highlights stocks meeting its technical criteria right now. Use it as a study starting point, not a signal.",
    ai:"The scanner groups stocks by a shared condition such as a price, volume, or positioning change. Studying why each appears builds pattern recognition over time.",
    copilot:"This scanner looks for a specific market condition and lists every stock that currently matches it. It is a discovery tool for learning, not a recommendation engine.",
    learn:"Scanners filter the market by rules. Learning to read why a stock appears, and confirming with your own analysis, is the core skill.",
    similar:["Volume Spike Scanner","RSI Scanner","Breakout Scanner"] },
  breakout:{ title:"Breakout Scanner",
    summary:"Stocks closing above a recent resistance zone with rising volume. Breakouts show momentum but can fail without follow-through.",
    ai:"A breakout means price has cleared a level many traders watched. Rising volume on the break suggests genuine interest rather than a false move. Sellers of resistance may be stepping back, letting price move up. The key study is whether volume confirms and whether the level holds on a retest. Breakouts into a strong trend tend to follow through more often than those against it.",
    copilot:"The Breakout Scanner finds stocks pushing above resistance with volume support. It teaches you to spot momentum shifts. It never tells you to buy; it shows you where to study.",
    learn:"A breakout is a move above resistance. Volume confirmation and a successful retest raise its quality. Many breakouts fail, so confirmation matters.",
    similar:["Breakdown Scanner","Volume Spike Scanner","ORB Scanner"] },
  breakdown:{ title:"Breakdown Scanner",
    summary:"Stocks closing below a recent support zone with rising volume. Breakdowns show weakness but can reverse sharply.",
    ai:"A breakdown is price falling through a level buyers defended. Rising volume suggests real selling pressure. The study is whether the level now acts as resistance and whether sellers stay in control. Breakdowns in a weak market follow through more often than those in a strong one.",
    copilot:"The Breakdown Scanner finds stocks losing support with volume. It teaches you to recognise weakness. It never suggests selling; it shows you where to learn.",
    learn:"A breakdown is a move below support. Confirmation and follow-through matter, as many breakdowns reverse on a bounce.",
    similar:["Breakout Scanner","Volume Spike Scanner"] },
  volspike:{ title:"Volume Spike Scanner",
    summary:"Stocks trading at unusually high volume versus their average, often a sign of fresh interest or news.",
    ai:"A volume spike means far more shares are changing hands than usual, measured by Relative Volume. High RVOL often accompanies news, breakouts, or institutional activity. The study is whether the volume supports a price move or signals distribution. Volume without price progress can hint at a struggle between buyers and sellers.",
    copilot:"The Volume Spike Scanner finds unusual activity using RVOL. It teaches you to notice when something has changed. It is educational, not a call to act.",
    learn:"Relative Volume compares today's volume to the average. A reading above 2 is a strong spike worth studying.",
    similar:["Breakout Scanner","Delivery Volume Scanner"] },
  rsi:{ title:"RSI Scanner",
    summary:"Stocks reaching overbought or oversold RSI zones, a study of momentum extremes.",
    ai:"RSI measures momentum on a 0 to 100 scale. Above 70 is often called overbought; below 30 oversold. These are not signals by themselves; strong trends can stay overbought for a long time. The study is whether momentum is stretched and whether it is confirmed by price structure.",
    copilot:"The RSI Scanner finds momentum extremes. It teaches you to read momentum, not to trade blindly off a number.",
    learn:"RSI above 70 is overbought, below 30 oversold. In strong trends these levels can persist, so context matters.",
    similar:["Breakout Scanner","Volume Spike Scanner"] },
  pcr:{ title:"PCR Scanner",
    summary:"Stocks and indices where Put-Call Ratio reached an extreme versus their recent range.",
    ai:"PCR compares put OI to call OI. A high PCR shows heavy put writing, often read as supportive; a very high PCR can be contrarian. A low PCR shows heavy call activity. The study is positioning, not direction by itself. PCR works best alongside price and OI structure.",
    copilot:"The PCR Scanner finds positioning extremes in options. It teaches you to read crowd sentiment through option data.",
    learn:"PCR above 1 means more puts than calls in OI. Extremes can be contrarian. Always pair PCR with price.",
    similar:["Max Pain Scanner","OI Build-up Scanner"] }
};
