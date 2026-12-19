// BreakoutPro - components/chart/studySeries.js
// Puts the indicator lines from market/chartStudies.js on a Lightweight Charts chart.
// Overlays share the price pane; RSI and MACD each get their own pane under the price.
// build() makes the series for the studies that are on; fill() gives them data. Both are
// called again when studies are switched on or off (cheap: a few series).
// Rules: no backtick, no triple-equals, ASCII only.

import { LineSeries, HistogramSeries, LineStyle } from "lightweight-charts";
import { STUDIES, emaSeries, vwapSeries, rsiSeries, bollingerSeries, supertrendSeries, cprSeries, macdSeries } from "../../market/chartStudies.js";

var IST = 19800;
function line(pts){ return pts.map(function(p){ return p.gap ? { time:p.t + IST } : { time:p.t + IST, value:Math.round(p.v * 100) / 100 }; }); }

// st: { [key]: { series:[...], guides:[...] } }. Returns the new st.
export function buildStudies(chart, old, ind, c, height){
  removeStudies(chart, old);
  var st = {}, pane = 1;
  STUDIES.forEach(function(s){
    if(!ind[s.key] || s.key == "vol") return;
    var base = { lastValueVisible:false, priceLineVisible:false, crosshairMarkerVisible:false };
    function add(opts, p){ return chart.addSeries(LineSeries, Object.assign({}, base, opts), p || 0); }
    var e = { series:[], guides:[] };
    if(s.key == "ema20" || s.key == "ema50" || s.key == "ema200" || s.key == "vwap") e.series.push(add({ color:s.color, lineWidth:2, title:s.label }));
    else if(s.key == "bb"){
      e.series.push(add({ color:s.color, lineWidth:1, title:"BB" }));
      e.series.push(add({ color:s.color, lineWidth:1, lineStyle:LineStyle.Dashed }));
      e.series.push(add({ color:s.color, lineWidth:1 }));
    }
    else if(s.key == "st") e.series.push(add({ color:s.color, lineWidth:2, title:"ST" }));
    else if(s.key == "cpr"){
      e.series.push(add({ color:s.color, lineWidth:2, title:"P", lineStyle:LineStyle.Solid }));
      e.series.push(add({ color:s.color, lineWidth:1, title:"TC", lineStyle:LineStyle.Dashed }));
      e.series.push(add({ color:s.color, lineWidth:1, title:"BC", lineStyle:LineStyle.Dashed }));
    }
    else if(s.key == "rsi"){
      var r = add({ color:s.color, lineWidth:1, title:"RSI 14", lastValueVisible:true }, pane);
      e.series.push(r);
      e.guides = [70, 30].map(function(lv){ return r.createPriceLine({ price:lv, color:c.text3, lineWidth:1, lineStyle:LineStyle.Dashed, axisLabelVisible:true, title:"" }); });
      e.pane = pane++;
    }
    else if(s.key == "macd"){
      e.series.push(chart.addSeries(HistogramSeries, { lastValueVisible:false, priceLineVisible:false }, pane));
      e.series.push(add({ color:c.blue, lineWidth:1, title:"MACD", lastValueVisible:true }, pane));
      e.series.push(add({ color:"#F59E0B", lineWidth:1, title:"Signal", lastValueVisible:true }, pane));
      e.pane = pane++;
    }
    st[s.key] = e;
  });
  try{
    var ps = chart.panes();
    for(var i = 1; i < ps.length; i++) ps[i].setHeight(Math.round(height * 0.2));
  }catch(err){}
  return st;
}

export function removeStudies(chart, st){
  if(!st) return;
  Object.keys(st).forEach(function(k){ (st[k].series || []).forEach(function(s){ try{ chart.removeSeries(s); }catch(e){} }); });
}

// intraday: candles are intraday; vol: the instrument has volume.
export function fillStudies(st, data, c, intraday, vol){
  Object.keys(st || {}).forEach(function(k){
    var S = st[k].series;
    if(k == "ema20") S[0].setData(line(emaSeries(data, 20)));
    else if(k == "ema50") S[0].setData(line(emaSeries(data, 50)));
    else if(k == "ema200") S[0].setData(line(emaSeries(data, 200)));
    else if(k == "vwap") S[0].setData(intraday && vol ? line(vwapSeries(data)) : []);
    else if(k == "bb"){ var b = bollingerSeries(data, 20, 2); S[0].setData(line(b.upper)); S[1].setData(line(b.mid)); S[2].setData(line(b.lower)); }
    else if(k == "st") S[0].setData(supertrendSeries(data, 10, 3).map(function(p){ return { time:p.t + IST, value:Math.round(p.v * 100) / 100, color:p.dir == 1 ? c.up : c.down }; }));
    else if(k == "cpr"){ var cp = intraday ? cprSeries(data) : { pivot:[], tc:[], bc:[] }; S[0].setData(line(cp.pivot)); S[1].setData(line(cp.tc)); S[2].setData(line(cp.bc)); }
    else if(k == "rsi") S[0].setData(line(rsiSeries(data, 14)));
    else if(k == "macd"){
      var m = macdSeries(data, 12, 26, 9);
      S[0].setData(m.hist.map(function(p){ return { time:p.t + IST, value:Math.round(p.v * 100) / 100, color:p.v >= 0 ? "rgba(34,197,94,0.5)" : "rgba(239,68,68,0.5)" }; }));
      S[1].setData(line(m.macd)); S[2].setData(line(m.signal));
    }
  });
}
