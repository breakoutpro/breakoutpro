// BreakoutPro - utils/tradeCalc.js
// Pure maths for the Trading Calculators screen (screens/TradingCalculators.jsx):
// position size, brokerage + statutory charges, and margin. No network, no stored data:
// every number comes from what the user types. Data only, not advice.
// Charge rates: typical NSE discount-broker schedule, checked on a public broker charges page
// in Dec 2026 (futures STT 0.05%, options STT 0.15% on premium). Brokers differ; the screen says so.
// Rules: no backtick, no triple-equals, ASCII only.

export var CHARGE_RATES_AS_OF = "Dec 2026";

// pct values are in percent (0.1 means 0.1%).
export var CHARGE_RATES = {
  delivery: { label:"Equity Delivery", brokeragePct:0, brokerageCap:0, flat:0, sttBuyPct:0.1, sttSellPct:0.1, txnPct:0.00307, stampBuyPct:0.015 },
  intraday: { label:"Equity Intraday", brokeragePct:0.03, brokerageCap:20, flat:0, sttBuyPct:0, sttSellPct:0.025, txnPct:0.00307, stampBuyPct:0.003 },
  futures:  { label:"Futures", brokeragePct:0.03, brokerageCap:20, flat:0, sttBuyPct:0, sttSellPct:0.05, txnPct:0.00183, stampBuyPct:0.002 },
  options:  { label:"Options (on premium)", brokeragePct:0, brokerageCap:0, flat:20, sttBuyPct:0, sttSellPct:0.15, txnPct:0.03553, stampBuyPct:0.003 }
};
export var GST_PCT = 18;
export var SEBI_PER_CRORE = 10;

function num(v){ var n = typeof v == "number" ? v : parseFloat(v); return isFinite(n) ? n : null; }
function r2(v){ return Math.round(v * 100) / 100; }

function brokerageFor(rate, value){
  if(rate.flat) return value > 0 ? rate.flat : 0;
  if(!rate.brokeragePct) return 0;
  var b = value * rate.brokeragePct / 100;
  return rate.brokerageCap ? Math.min(b, rate.brokerageCap) : b;
}

// One round trip: buy qty at buy, sell qty at sell. For options, buy / sell are premiums.
// Returns null when an input is missing or not positive.
export function brokerageCalc(segment, buy, sell, qty){
  var rate = CHARGE_RATES[segment];
  var b = num(buy), s = num(sell), q = num(qty);
  if(!rate || b == null || s == null || q == null || b <= 0 || s <= 0 || q <= 0) return null;
  var buyVal = b * q, sellVal = s * q, turnover = buyVal + sellVal;
  var brokerage = brokerageFor(rate, buyVal) + brokerageFor(rate, sellVal);
  var stt = buyVal * rate.sttBuyPct / 100 + sellVal * rate.sttSellPct / 100;
  var txn = turnover * rate.txnPct / 100;
  var sebi = turnover * SEBI_PER_CRORE / 10000000;
  var stamp = buyVal * rate.stampBuyPct / 100;
  var gst = (brokerage + txn + sebi) * GST_PCT / 100;
  var total = brokerage + stt + txn + sebi + stamp + gst;
  var gross = sellVal - buyVal;
  return {
    turnover:r2(turnover), brokerage:r2(brokerage), stt:r2(stt), txn:r2(txn), sebi:r2(sebi), stamp:r2(stamp), gst:r2(gst),
    total:r2(total), gross:r2(gross), net:r2(gross - total),
    breakevenPts:r2(total / q)
  };
}

// Risk-based position size: how many shares so that a stop-loss hit loses riskPct of capital.
// lot (optional, F&O): rounds the quantity down to whole lots.
export function positionSize(capital, riskPct, entry, stop, lot){
  var cap = num(capital), rp = num(riskPct), e = num(entry), st = num(stop), l = num(lot);
  if(cap == null || rp == null || e == null || st == null || cap <= 0 || rp <= 0 || e <= 0 || st <= 0 || e == st) return null;
  var perShare = Math.abs(e - st);
  var riskAmt = cap * rp / 100;
  var qty = Math.floor(riskAmt / perShare);
  if(l != null && l > 0) qty = Math.floor(qty / l) * l;
  return {
    riskAmount:r2(riskAmt), riskPerShare:r2(perShare), qty:qty,
    lots:l != null && l > 0 ? qty / l : null,
    positionValue:r2(qty * e), lossAtStop:r2(qty * perShare),
    capitalPct:r2((qty * e / cap) * 100),
    side:st < e ? "long" : "short"
  };
}

// Margin needed = position value x margin %. marginPct is what the exchange / broker asks
// (equity delivery 100%; equity intraday at least 20% under SEBI's peak-margin rules for most
// stocks; F&O = SPAN + exposure from the broker's margin page).
export function marginCalc(price, qty, marginPct, available){
  var p = num(price), q = num(qty), m = num(marginPct), a = num(available);
  if(p == null || q == null || m == null || p <= 0 || q <= 0 || m <= 0 || m > 100) return null;
  var value = p * q;
  var need = value * m / 100;
  return {
    value:r2(value), margin:r2(need), leverage:r2(100 / m),
    shortfall:a != null && a >= 0 ? r2(Math.max(0, need - a)) : null,
    maxQty:a != null && a > 0 ? Math.floor(a / (p * m / 100)) : null
  };
}
