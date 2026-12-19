// BreakoutPro - api/_lib/indexFallback.js
// Dec 19 (his ask): an index with no live quote (weekend, holiday, after
// hours or a quote hiccup) is filled from the LAST COMPLETED NSE SESSION:
// close, previous close and % change from the real daily candles. Never a
// made-up number - no candles, no value.
// Rules: no backtick, no triple-equals, ASCII only.

var SESSION_CLOSE_MS = (6 * 60 + 15) * 60 * 1000; // daily candle time is 09:15 IST, the close is 15:30 IST

function istDate(ms){
  var d = new Date(ms + 19800000);
  var m = d.getUTCMonth() + 1, day = d.getUTCDate();
  return d.getUTCFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
}

// candles: [{c,h,l,t}] oldest first. Returns an index entry or null.
export function indexFromCandles(candles, now){
  if(!candles || candles.length < 2) return null;
  var last = candles[candles.length - 1], prev = candles[candles.length - 2];
  if(!last || last.c == null || !prev || prev.c == null || !(prev.c > 0)) return null;
  var t = now != null ? now : Date.now();
  var closeTs = last.t != null ? last.t + SESSION_CLOSE_MS : null;
  // A candle from a session still running has no close yet: date it as older
  // than 15 minutes so it can never read as live.
  if(closeTs == null || closeTs > t) closeTs = t - 16 * 60 * 1000;
  var r2 = function(v){ return v == null ? null : Math.round(v * 100) / 100; };
  return {
    ltp:r2(last.c), prevClose:r2(prev.c), open:null, high:r2(last.h), low:r2(last.l),
    chgPct:Math.round(((last.c - prev.c) / prev.c) * 100 * 10000) / 10000,
    volume:null, lastSession:true, sessionDate:last.t != null ? istDate(last.t) : null,
    freshness:{ sourceTimestamp:closeTs, fetchedAt:t, freshnessSeconds:Math.round((t - closeTs) / 1000),
      status:"DELAYED", delayedBySec:null, delayKnown:false, statusReason:"last_session" }
  };
}
