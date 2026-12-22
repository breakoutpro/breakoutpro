// BreakoutPro - src/market/liveTick.js
// Dec 22 (his ask): the chart must run live during market hours. Candles are
// re-read every 20 s; between those reads, the live price (Angel One, real
// time) moves the last candle every few seconds, and starts the next candle
// when its time comes. Pure helper: no fetch, no chart calls.
// Rules: no backtick, no triple-equals, ASCII only.

export var TF_SECONDS = { "1m":60, "2m":120, "3m":180, "4m":240, "5m":300, "10m":600, "15m":900, "30m":1800, "1h":3600, "75m":4500, "125m":7500 };

var IST = 19800;
var CLOSE_MIN = 15 * 60 + 30;   // 15:30 IST

function isNum(v){ return typeof v == "number" && isFinite(v); }
function dayOf(t){ return Math.floor((t + IST) / 86400); }
function istMinutes(t){ return Math.floor(((t + IST) % 86400) / 60); }

// data: candles [{t,o,h,l,c,v}] oldest first (t = bar start, epoch seconds).
// price / asOfMs: the live quote. Returns { data, kind } where kind is
// "last" (last candle moved) or "new" (next candle started), or null when
// the tick does not fit (wrong timeframe, old quote, another day, after close).
export function applyTick(data, tf, price, asOfMs){
  var step = TF_SECONDS[tf];
  if(!step || !isNum(price) || !(price > 0) || !isNum(asOfMs) || !data || !data.length) return null;
  var last = data[data.length - 1];
  if(!last || !isNum(last.t)) return null;
  var at = Math.floor(asOfMs / 1000);
  if(at < last.t || dayOf(at) != dayOf(last.t)) return null;
  if(at < last.t + step){
    var moved = { t:last.t, o:last.o, h:Math.max(last.h, price), l:Math.min(last.l, price), c:price, v:last.v };
    return { data:data.slice(0, -1).concat([moved]), kind:"last" };
  }
  var t = last.t + Math.floor((at - last.t) / step) * step;
  if(istMinutes(t) >= CLOSE_MIN) return null;
  return { data:data.concat([{ t:t, o:price, h:price, l:price, c:price, v:0 }]), kind:"new" };
}
