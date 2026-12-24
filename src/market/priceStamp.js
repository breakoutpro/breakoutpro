import { istParts } from "../screens/DirectionEngine.js";
import { isTradingDayIndex } from "../screens/BreakoutTfEngine.js";

// BreakoutPro - src/market/priceStamp.js
// Dec 24 (his ask): every price on Home, Scanner and Watchlist comes from the ONE live quote store
// (src/market/marketClient.js) and carries a short time stamp beside it:
//   "Live \u2022 09:42"   the broker feed says real time and the quote is under 2 minutes old
//   "Close \u2022 23 Dec" the market is closed: the last session's closing price, with that session's date
//   "Delayed \u2022 09:42" market open but the quote is not verified real time
// The close date is the last NSE session that had started at the quote time (holiday aware), not the
// quote's own clock: before 09:15 the broker still answers with yesterday's close but today's time.
// mergeLive() puts the live quote on top of scanner rows (daily candles), so Home, Scanner and Markets
// show the same number as Watchlist; a stock the quote store has not answered keeps the scanner's
// last daily close, labelled "Close \u2022 <its date>". Nothing is invented.
// Rules: no backtick, no triple-equals, ASCII only.

var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var DOT = " \u2022 ";
var OPEN_MIN = 555; // 09:15 IST

function fin(v){ return typeof v == "number" && isFinite(v); }
function p2(n){ return n < 10 ? "0" + n : String(n); }

// "09:42" (IST) from epoch ms, or "".
export function istHm(ms){
  if(!fin(ms) || ms <= 0) return "";
  var d = new Date(ms + 19800000);
  return p2(d.getUTCHours()) + ":" + p2(d.getUTCMinutes());
}

// IST day index (days since epoch) of the last session that had opened by ms.
export function closeSessionDay(ms){
  var p = istParts(ms);
  var day = p.day;
  if(!isTradingDayIndex(day) || p.min < OPEN_MIN) day--;
  for(var i = 0; i < 12 && !isTradingDayIndex(day); i++) day--;
  return day;
}

// "23 Dec" from an IST day index.
export function dayLabel(day){
  var d = new Date(day * 86400000);
  return d.getUTCDate() + " " + MON[d.getUTCMonth()];
}

// "23 Dec" from "2026-12-23" (the scanner's session date), or "".
export function isoDayLabel(iso){
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if(!m) return "";
  var mo = parseInt(m[2], 10) - 1;
  return mo >= 0 && mo < 12 ? parseInt(m[3], 10) + " " + MON[mo] : "";
}

// Pure. q: a labelled quote from the store. Returns { kind, text, live }.
export function priceStamp(q, now){
  if(!q || q.price == null || q.status == "UNAVAILABLE") return { kind:"none", text:"", live:false };
  var t = fin(q.asOf) ? q.asOf : null;
  if(q.status == "LIVE") return { kind:"live", text:"Live" + DOT + istHm(t), live:true };
  if(q.closed){
    var day = closeSessionDay(t != null ? t : (fin(now) ? now : Date.now()));
    return { kind:"close", text:"Close" + DOT + dayLabel(day), live:false };
  }
  if(q.status == "STALE") return { kind:"stale", text:"Old" + DOT + (t != null ? dayLabel(istParts(t).day) + " " + istHm(t) : ""), live:false };
  return { kind:"delayed", text:"Delayed" + DOT + istHm(t), live:false };
}

// Pure. rows: [{ sym, ltp, chgPct, date? }] (scanner shape). quotes: useQuotes().quotes.
// Each row gets ltp / chgPct / change from the live quote when it has a price, plus stamp and live.
export function mergeLive(rows, quotes, now){
  quotes = quotes || {};
  return (rows || []).map(function(r){
    if(!r) return r;
    var q = quotes[r.sym];
    if(q && q.price != null && q.status != "UNAVAILABLE"){
      var st = priceStamp(q, now);
      return Object.assign({}, r, { ltp:q.price, chgPct:fin(q.changePct) ? q.changePct : null, change:fin(q.change) ? q.change : null,
        stamp:st.text, live:st.live, priceFrom:"quote" });
    }
    var lbl = isoDayLabel(r.date);
    return Object.assign({}, r, { change:null, stamp:lbl ? "Close" + DOT + lbl : "", live:false, priceFrom:"scan" });
  });
}
