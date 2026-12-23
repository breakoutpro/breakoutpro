// BreakoutPro - utils/portfolioMath.js
// Holdings + P&L for the Portfolio tracker (screens/portfolio/PortfolioTracker.jsx).
// Price for each holding: the live quote from the shared quote store when it has one,
// else the price the user typed. Each row says which one it used.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v * 100) / 100; }

export function holdingRows(holdings, quotes){
  var qs = quotes || {};
  return (holdings || []).map(function(h){
    var q = qs[h.symbol];
    var live = q && isNum(q.price) && q.price > 0 && q.status != "UNAVAILABLE";
    var ltp = live ? q.price : (isNum(h.currentPrice) && h.currentPrice > 0 ? h.currentPrice : null);
    var invested = h.qty * h.avgBuyPrice;
    var value = ltp != null ? h.qty * ltp : null;
    var dayChg = live && isNum(q.change) ? h.qty * q.change : null;
    return {
      id:h.id, symbol:h.symbol, qty:h.qty, avg:h.avgBuyPrice, ltp:ltp, live:!!live, quote:live ? q : null,
      invested:r2(invested), value:value != null ? r2(value) : null,
      pnl:value != null ? r2(value - invested) : null,
      pnlPct:value != null && invested > 0 ? r2(((value - invested) / invested) * 100) : null,
      dayPnl:dayChg != null ? r2(dayChg) : null
    };
  });
}

export function portfolioTotals(rows){
  var inv = 0, val = 0, day = 0, dayKnown = false, priced = 0;
  (rows || []).forEach(function(r){
    if(r.value == null) return;
    priced++;
    inv += r.invested; val += r.value;
    if(r.dayPnl != null){ day += r.dayPnl; dayKnown = true; }
  });
  return {
    count:(rows || []).length, priced:priced,
    invested:r2(inv), value:r2(val), pnl:r2(val - inv),
    pnlPct:inv > 0 ? r2(((val - inv) / inv) * 100) : null,
    dayPnl:dayKnown ? r2(day) : null
  };
}
