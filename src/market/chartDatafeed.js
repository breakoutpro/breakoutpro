// BreakoutPro - src/market/chartDatafeed.js
// One candle source for every chart in the app.
//   loadCandles(symbol, tf)  -> the Pro chart (Lightweight Charts) uses this today.
//   tvDatafeed()             -> the same candles in the shape TradingView's Advanced Charts
//                               library asks for (its "Datafeed API": onReady, searchSymbols,
//                               resolveSymbol, getBars, subscribeBars, unsubscribeBars).
// The Advanced Charts library itself is NOT in this repo: TradingView gives it only to approved
// companies, from a private GitHub repo, and it may not be put in a public repo. If it is ever
// approved and hosted, it can be pointed at tvDatafeed() without changing the server.
// Candles: /api/market?action=procandles (Dhan, then Angel One, then the backup feed).
// Rules: no backtick, no triple-equals, ASCII only.

import { fromRows } from "./proChartModel.js";

export var CHART_TIMEFRAMES = ["1m", "2m", "3m", "4m", "5m", "10m", "15m", "30m", "1h", "75m", "125m", "1D", "1W"];

// Index option contract keys: "NIFTY-25600-CE" = NIFTY 25600 call, nearest weekly expiry.
var OPTION_KEY = /^(NIFTY|BANKNIFTY|FINNIFTY|SENSEX)-(\d{3,6})-(CE|PE)$/;
export function isOptionKey(sym){ return OPTION_KEY.test(String(sym || "")); }
export function optionKey(under, strike, type){ return String(under).toUpperCase() + "-" + Math.round(Number(strike)) + "-" + String(type).toUpperCase(); }
// Readable name for any chart symbol: "NIFTY-25600-CE" -> "NIFTY 25600 CE", "BANKNIFTY" -> "BANK NIFTY".
export function symbolLabel(sym){
  var s = String(sym || "").toUpperCase();
  if(OPTION_KEY.test(s)) return s.replace(/-/g, " ");
  if(s == "NIFTY") return "NIFTY 50";
  if(s == "BANKNIFTY") return "BANK NIFTY";
  if(s == "FINNIFTY") return "FIN NIFTY";
  return s;
}

// Our timeframe <-> TradingView resolution string.
var TF_TO_RES = { "1m":"1", "2m":"2", "3m":"3", "4m":"4", "5m":"5", "10m":"10", "15m":"15", "30m":"30", "1h":"60", "75m":"75", "125m":"125", "1D":"1D", "1W":"1W" };
export function tfToResolution(tf){ return TF_TO_RES[tf] || null; }
export function resolutionToTf(res){
  var r = String(res || "").toUpperCase();
  if(r == "D") r = "1D";
  if(r == "W") r = "1W";
  for(var k in TF_TO_RES) if(TF_TO_RES[k] == r) return k;
  return null;
}

// -> Promise<{ ok, candles:[{t,o,h,l,c,v}], source, isIndex, built, volumeAvailable, reason }>
export function loadCandles(symbol, tf, signal){
  var url = "/api/market?action=procandles&symbol=" + encodeURIComponent(symbol) + "&tf=" + encodeURIComponent(tf);
  return fetch(url, signal ? { signal:signal } : {})
    .then(function(r){ return r.json(); })
    .then(function(d){
      if(!d || !d.ok || !d.candles || !d.candles.length) return { ok:false, reason:(d && d.reason) || "no_candles", candles:[] };
      return { ok:true, candles:fromRows(d.candles), source:d.source, isIndex:!!d.isIndex, isOption:!!d.isOption, expiry:d.expiry || null, built:d.built, volumeAvailable:!!d.volumeAvailable };
    });
}

// Dec 22: live price for the chart's last candle (Angel One first, real time).
// -> Promise<{ ok, price, asOf (ms), source }>
export function loadTick(symbol){
  return fetch("/api/market?action=tick&symbol=" + encodeURIComponent(symbol))
    .then(function(r){ return r.json(); })
    .then(function(d){
      if(!d || !d.ok || typeof d.price != "number" || typeof d.asOf != "number") return { ok:false };
      return { ok:true, price:d.price, asOf:d.asOf, source:d.source || null, volume:typeof d.volume == "number" ? d.volume : null };
    });
}

// TradingView Datafeed API adapter (used only if Advanced Charts is ever added).
// search(query) -> [{ sym, name, index }] comes from market/instruments.js.
export function tvDatafeed(search, isOpen){
  var subs = {};
  var config = {
    supported_resolutions:CHART_TIMEFRAMES.map(tfToResolution),
    exchanges:[{ value:"NSE", name:"NSE", desc:"National Stock Exchange of India" }],
    symbols_types:[{ name:"Stock", value:"stock" }, { name:"Index", value:"index" }]
  };
  return {
    onReady:function(cb){ setTimeout(function(){ cb(config); }, 0); },
    searchSymbols:function(input, exchange, type, onResult){
      var hits = (search ? search(input) : []) || [];
      onResult(hits.map(function(h){ return { symbol:h.sym, full_name:"NSE:" + h.sym, description:h.name || h.sym, exchange:"NSE", type:h.index ? "index" : "stock" }; }));
    },
    resolveSymbol:function(name, onResolve){
      var sym = String(name || "").replace(/^NSE:/i, "").toUpperCase();
      setTimeout(function(){
        onResolve({ name:sym, ticker:sym, description:sym, type:"stock", session:"0915-1530", timezone:"Asia/Kolkata",
          exchange:"NSE", listed_exchange:"NSE", format:"price", minmov:5, pricescale:100,
          has_intraday:true, has_daily:true, has_weekly_and_monthly:true, supported_resolutions:config.supported_resolutions,
          volume_precision:0, data_status:"streaming" });
      }, 0);
    },
    getBars:function(info, res, period, onResult, onError){
      var tf = resolutionToTf(res);
      if(!tf){ onError("unsupported resolution"); return; }
      loadCandles(info.ticker || info.name, tf).then(function(r){
        if(!r.ok){ onResult([], { noData:true }); return; }
        var bars = r.candles.filter(function(c){ return c.t >= period.from && c.t < period.to; })
          .map(function(c){ return { time:c.t * 1000, open:c.o, high:c.h, low:c.l, close:c.c, volume:c.v }; });
        onResult(bars, { noData:!bars.length });
      }).catch(function(){ onError("network"); });
    },
    subscribeBars:function(info, res, onTick, uid){
      var tf = resolutionToTf(res);
      if(!tf) return;
      subs[uid] = setInterval(function(){
        if(isOpen && !isOpen()) return;
        loadCandles(info.ticker || info.name, tf).then(function(r){
          if(!r.ok || !r.candles.length) return;
          var c = r.candles[r.candles.length - 1];
          onTick({ time:c.t * 1000, open:c.o, high:c.h, low:c.l, close:c.c, volume:c.v });
        }).catch(function(){});
      }, 20000);
    },
    unsubscribeBars:function(uid){ if(subs[uid]){ clearInterval(subs[uid]); delete subs[uid]; } }
  };
}
