import { useEffect, useRef, useState } from "react";
import { createChart, CandlestickSeries, HistogramSeries, LineSeries, CrosshairMode, LineStyle } from "lightweight-charts";
import { useTheme } from "../theme/ThemeProvider";
import { getMarketStatus } from "../utils/marketStatus";
import { PRO_TIMEFRAMES, INTRADAY_TF, previousDayLevels, swingLevels, volumeProfile, fromRows, emaSeries, vwapSeries, rsiSeries, INDICATORS } from "../market/proChartModel";

// BreakoutPro - components/ProChart.jsx
// Interactive Pro candlestick chart (TradingView Lightweight Charts) for Stock 360 and Scalper.
//   Timeframes: 1m 2m 3m 4m 5m 10m 15m 30m 75m 125m 1D 1W
//   Volume bars, horizontal volume profile (POC highlighted), live LTP price tag,
//   support / resistance lines (previous day high / low + swing levels), touch crosshair
//   with an OHLC + volume read-out.
//   Indicator toggles: 20 EMA, 50 EMA, VWAP (intraday, resets each IST day, needs volume) and
//   RSI 14 in its own pane under the price. All computed from the candles on screen.
// Candles: /api/market?action=procandles (Dhan intraday / historical, a backup feed otherwise).
// Intraday timeframes refresh every 20 s while the NSE session is open.
// props: symbol, tf (start timeframe), height, levels ([{ price, label, color }] extra lines,
//        e.g. CPR from Scalper), onTf(tf)
// Rules: no backtick, no triple-equals, ASCII only.

var IST = 19800;
var POLL_MS = 20000;
var TF_KEY = "bp_prochart_tf";
var IND_KEY = "bp_prochart_ind";

function loadInd(){
  try{ var o = JSON.parse(localStorage.getItem(IND_KEY) || "null"); if(o && typeof o == "object") return o; }catch(e){}
  return { ema20:true };
}

function fmt(n){
  if(n == null || !isFinite(n)) return "--";
  return Number(n).toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });
}
function fmtVol(v){
  if(!v) return "0";
  if(v >= 1e7) return (v / 1e7).toFixed(2) + " Cr";
  if(v >= 1e5) return (v / 1e5).toFixed(2) + " L";
  if(v >= 1e3) return (v / 1e3).toFixed(1) + " K";
  return String(Math.round(v));
}

function clockIst(ms){
  var d = new Date(ms + IST * 1000);
  var h = d.getUTCHours(), m = d.getUTCMinutes();
  return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
}

function loadTf(fallback){
  try{ var t = localStorage.getItem(TF_KEY); if(t && PRO_TIMEFRAMES.indexOf(t) >= 0) return t; }catch(e){}
  return fallback;
}

export default function ProChart(props){
  var c = useTheme().c;
  var symbol = String(props.symbol || "").toUpperCase();
  var [tf, setTfState] = useState(function(){ return props.tf || loadTf("5m"); });
  var [state, setState] = useState({ loading:true, error:null, source:null, isIndex:false, built:null });
  var [legend, setLegend] = useState(null);
  var [showProfile, setShowProfile] = useState(true);
  var [ind, setInd] = useState(loadInd);
  var boxRef = useRef(null), canvasRef = useRef(null);
  var ref = useRef({ chart:null, candle:null, vol:null, lines:[], data:[], profileOn:true, ind:loadInd(), isSeries:{}, rsiGuides:[] });
  var height = props.height || 380;

  function setTf(t){
    setTfState(t);
    try{ localStorage.setItem(TF_KEY, t); }catch(e){}
    if(props.onTf) props.onTf(t);
  }

  // Create the chart once per theme.
  useEffect(function(){
    var el = boxRef.current;
    if(!el) return;
    var chart = createChart(el, {
      width:el.clientWidth || 340, height:height,
      // attributionLogo off: the floating logo sat on the candles and the % labels (Dec 18).
      // TradingView is credited with a link under the chart instead, as its licence asks.
      layout:{ background:{ color:"transparent" }, textColor:c.text2, fontSize:12, fontFamily:"Inter, Arial, sans-serif", attributionLogo:false },
      grid:{ vertLines:{ color:c.border, style:LineStyle.Dotted }, horzLines:{ color:c.border, style:LineStyle.Dotted } },
      rightPriceScale:{ borderColor:c.border, scaleMargins:{ top:0.08, bottom:0.22 } },
      timeScale:{ borderColor:c.border, timeVisible:true, secondsVisible:false, rightOffset:4, barSpacing:7 },
      crosshair:{ mode:CrosshairMode.Normal },
      handleScroll:{ vertTouchDrag:false },
      localization:{ priceFormatter:function(p){ return fmt(p); } }
    });
    var candle = chart.addSeries(CandlestickSeries, {
      upColor:c.up, downColor:c.down, borderUpColor:c.up, borderDownColor:c.down, wickUpColor:c.up, wickDownColor:c.down,
      lastValueVisible:true, priceLineVisible:true
    });
    var vol = chart.addSeries(HistogramSeries, { priceScaleId:"vol", priceFormat:{ type:"volume" }, lastValueVisible:false, priceLineVisible:false });
    chart.priceScale("vol").applyOptions({ scaleMargins:{ top:0.82, bottom:0 }, visible:false });
    ref.current.chart = chart; ref.current.candle = candle; ref.current.vol = vol;

    function onMove(p){
      if(!p || !p.time || !p.seriesData){ setLegend(null); return; }
      var bar = p.seriesData.get(candle), vb = p.seriesData.get(vol);
      if(!bar){ setLegend(null); return; }
      setLegend({ o:bar.open, h:bar.high, l:bar.low, c:bar.close, v:vb ? vb.value : null, t:p.time });
    }
    chart.subscribeCrosshairMove(onMove);
    chart.timeScale().subscribeVisibleLogicalRangeChange(drawProfile);
    var ro = typeof ResizeObserver != "undefined" ? new ResizeObserver(function(){
      chart.applyOptions({ width:el.clientWidth });
      drawProfile();
    }) : null;
    if(ro) ro.observe(el);
    return function(){
      if(ro) ro.disconnect();
      chart.unsubscribeCrosshairMove(onMove);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(drawProfile);
      chart.remove();
      ref.current.chart = null; ref.current.candle = null; ref.current.vol = null; ref.current.lines = [];
      ref.current.isSeries = {}; ref.current.rsiGuides = [];
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.scheme, height]);

  // Horizontal volume profile, drawn on a canvas over the right side for the visible candles.
  function drawProfile(){
    var cv = canvasRef.current, r = ref.current;
    if(!cv || !r.chart || !r.candle) return;
    var w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if(!r.profileOn || !r.data.length) return;
    var range = r.chart.timeScale().getVisibleLogicalRange();
    var from = range ? Math.max(0, Math.floor(range.from)) : 0;
    var to = range ? Math.min(r.data.length - 1, Math.ceil(range.to)) : r.data.length - 1;
    var vis = r.data.slice(from, to + 1);
    var vp = volumeProfile(vis, 28);
    if(!vp) return;
    var scaleW = r.chart.priceScale("right").width() || 60;
    var maxW = Math.min(110, (w - scaleW) * 0.28);
    var right = w - scaleW - 2;
    vp.buckets.forEach(function(b, i){
      var y1 = r.candle.priceToCoordinate(b.hi), y2 = r.candle.priceToCoordinate(b.lo);
      if(y1 == null || y2 == null) return;
      var bw = vp.max ? (b.vol / vp.max) * maxW : 0;
      ctx.fillStyle = i == vp.poc ? "rgba(245,158,11,0.45)" : "rgba(59,130,246,0.22)";
      ctx.fillRect(right - bw, Math.min(y1, y2) + 0.5, bw, Math.max(1, Math.abs(y2 - y1) - 1));
    });
    var pocY = r.candle.priceToCoordinate((vp.buckets[vp.poc].hi + vp.buckets[vp.poc].lo) / 2);
    if(pocY != null){
      ctx.fillStyle = "rgba(245,158,11,0.95)";
      ctx.font = "10px Inter, Arial, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("POC", right - 2, pocY - 3);
    }
  }

  // Support / resistance + caller's extra lines.
  function drawLevels(data){
    var r = ref.current;
    if(!r.candle) return;
    r.lines.forEach(function(l){ try{ r.candle.removePriceLine(l); }catch(e){} });
    r.lines = [];
    if(!data.length) return;
    var ltp = data[data.length - 1].c;
    function add(price, title, color, style, width){
      if(price == null || !isFinite(price)) return;
      r.lines.push(r.candle.createPriceLine({ price:price, color:color, lineWidth:width || 1, lineStyle:style, axisLabelVisible:true, title:title }));
    }
    if(INTRADAY_TF[tf]){
      var pd = previousDayLevels(data);
      if(pd){ add(pd.high, "PDH", "#F59E0B", LineStyle.Dashed, 2); add(pd.low, "PDL", "#F59E0B", LineStyle.Dashed, 2); }
    }
    var sw = swingLevels(data, ltp);
    sw.resistance.forEach(function(l, i){ add(l.price, "Res " + (i + 1), c.down, LineStyle.LargeDashed); });
    sw.support.forEach(function(l, i){ add(l.price, "Sup " + (i + 1), c.up, LineStyle.LargeDashed); });
    (props.levels || []).forEach(function(l){ add(l.price, l.label || "", l.color || c.blue, LineStyle.Dashed, 2); });
  }

  // Indicator lines. Overlays share the price scale; RSI gets its own pane (index 1).
  function drawIndicators(data){
    var r = ref.current;
    if(!r.chart) return;
    var on = r.ind || {};
    INDICATORS.forEach(function(it){
      var want = !!on[it.key] && data.length > 0;
      var s = r.isSeries[it.key];
      if(!want){
        if(s){ try{ r.chart.removeSeries(s); }catch(e){} r.isSeries[it.key] = null; }
        if(it.key == "rsi"){ r.rsiGuides = []; try{ if(r.chart.panes().length > 1) r.chart.removePane(1); }catch(e){} }
        return;
      }
      var pts;
      if(it.key == "ema20") pts = emaSeries(data, 20);
      else if(it.key == "ema50") pts = emaSeries(data, 50);
      else if(it.key == "vwap") pts = INTRADAY_TF[tf] ? vwapSeries(data) : [];
      else pts = rsiSeries(data, 14);
      if(!s){
        var opts = { color:it.color, lineWidth:it.key == "rsi" ? 1 : 2, lastValueVisible:false, priceLineVisible:false, crosshairMarkerVisible:false, title:it.label };
        s = it.key == "rsi" ? r.chart.addSeries(LineSeries, opts, 1) : r.chart.addSeries(LineSeries, opts);
        r.isSeries[it.key] = s;
        if(it.key == "rsi"){
          try{ r.chart.panes()[1].setHeight(Math.round(height * 0.24)); }catch(e){}
          r.rsiGuides = [70, 30].map(function(lv){ return s.createPriceLine({ price:lv, color:c.text3, lineWidth:1, lineStyle:LineStyle.Dashed, axisLabelVisible:true, title:"" }); });
        }
      }
      s.setData(pts.map(function(p){ return { time:p.t + IST, value:Math.round(p.v * 100) / 100 }; }));
    });
  }

  function apply(data, fresh){
    var r = ref.current;
    if(!r.candle) return;
    var cs = data.map(function(d){ return { time:d.t + IST, open:d.o, high:d.h, low:d.l, close:d.c }; });
    var vs = data.map(function(d){ return { time:d.t + IST, value:d.v || 0, color:d.c >= d.o ? "rgba(34,197,94,0.45)" : "rgba(239,68,68,0.45)" }; });
    var old = r.data;
    var sameStart = !fresh && old.length && data.length && old[0].t == data[0].t && data.length - old.length >= 0 && data.length - old.length <= 2;
    if(sameStart){
      for(var i = Math.max(0, old.length - 1); i < data.length; i++){ r.candle.update(cs[i]); r.vol.update(vs[i]); }
    } else {
      r.candle.setData(cs); r.vol.setData(vs);
      if(fresh){
        var n = data.length;
        r.chart.timeScale().setVisibleLogicalRange({ from:Math.max(0, n - (INTRADAY_TF[tf] ? 90 : 120)), to:n + 3 });
      }
    }
    r.data = data;
    drawIndicators(data);
    drawLevels(data);
    drawProfile();
  }

  // Load candles on symbol / timeframe change, then refresh intraday while the market is open.
  useEffect(function(){
    if(!symbol) return;
    var live = true, timer = null;
    setState(function(s){ return Object.assign({}, s, { loading:true, error:null }); });
    function load(fresh){
      return fetch("/api/market?action=procandles&symbol=" + encodeURIComponent(symbol) + "&tf=" + encodeURIComponent(tf))
        .then(function(r){ return r.json(); })
        .then(function(d){
          if(!live) return;
          if(!d || !d.ok || !d.candles || !d.candles.length){
            if(fresh) setState({ loading:false, error:"Chart data unavailable for " + symbol + " right now.", source:null, isIndex:false, built:null });
            return;
          }
          var data = fromRows(d.candles);
          apply(data, fresh);
          ref.current.vol.applyOptions({ visible:!!d.volumeAvailable });
          setState({ loading:false, error:null, source:d.source, isIndex:!!d.isIndex, built:d.built, vol:!!d.volumeAvailable, at:clockIst(Date.now()) });
        })
        .catch(function(){ if(live && fresh) setState({ loading:false, error:"Chart data unavailable right now.", source:null, isIndex:false, built:null }); });
    }
    load(true);
    if(INTRADAY_TF[tf]){
      timer = setInterval(function(){
        if(typeof document != "undefined" && document.hidden) return;
        if(getMarketStatus().status != "open") return;
        load(false);
      }, POLL_MS);
    }
    return function(){ live = false; if(timer) clearInterval(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, tf, c.scheme, height]);

  useEffect(function(){ ref.current.profileOn = showProfile; drawProfile(); }, [showProfile]);
  useEffect(function(){
    ref.current.ind = ind;
    try{ localStorage.setItem(IND_KEY, JSON.stringify(ind)); }catch(e){}
    drawIndicators(ref.current.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(ind), tf]);
  function toggleInd(k){ setInd(function(o){ var n = Object.assign({}, o); n[k] = !o[k]; return n; }); }
  useEffect(function(){ if(ref.current.data.length) drawLevels(ref.current.data); }, [JSON.stringify(props.levels || [])]);

  var last = ref.current.data.length ? ref.current.data[ref.current.data.length - 1] : null;
  var show = legend || (last ? { o:last.o, h:last.h, l:last.l, c:last.c, v:last.v } : null);
  var chip = function(active){ return { background:active ? c.blueSoft : "none", color:active ? c.blue : c.text2, border:"1px solid " + (active ? c.blue : c.border),
    borderRadius:8, padding:"5px 8px", fontSize:11, fontWeight:800, cursor:"pointer", fontFamily:"inherit", flexShrink:0 }; };

  return (
    <div data-testid="pro-chart" style={{ background:c.card, border:"1px solid " + c.border, borderRadius:12, padding:"8px 8px 6px", marginBottom:12 }}>
      <div style={{ display:"flex", gap:5, overflowX:"auto", paddingBottom:6, WebkitOverflowScrolling:"touch" }}>
        {PRO_TIMEFRAMES.map(function(t){ return <button key={t} onClick={function(){ setTf(t); }} style={chip(t == tf)}>{t}</button>; })}
        <button onClick={function(){ setShowProfile(!showProfile); }} style={chip(showProfile)} title="Volume profile">VP</button>
      </div>
      <div data-testid="pro-chart-indicators" style={{ display:"flex", gap:5, overflowX:"auto", paddingBottom:6, WebkitOverflowScrolling:"touch", alignItems:"center" }}>
        <span style={{ fontSize:10, fontWeight:800, color:c.text3, flexShrink:0 }}>INDICATORS</span>
        {INDICATORS.map(function(it){
          var on = !!ind[it.key];
          var off = it.key == "vwap" && (!INTRADAY_TF[tf] || state.isIndex);
          return (
            <button key={it.key} onClick={function(){ toggleInd(it.key); }} aria-pressed={on} title={off ? "VWAP needs intraday candles with volume" : it.label}
              style={Object.assign(chip(on), { display:"inline-flex", alignItems:"center", gap:5, opacity:off ? 0.5 : 1 })}>
              <span style={{ width:10, height:3, borderRadius:2, background:it.color }}></span>{it.label}
            </button>
          );
        })}
      </div>
      <div style={{ display:"flex", flexWrap:"wrap", gap:"2px 10px", fontSize:11, color:c.text2, fontFamily:"inherit", minHeight:16, padding:"0 2px 4px" }}>
        <span style={{ fontWeight:900, color:c.text1, fontFamily:"Inter, Arial, sans-serif" }}>{symbol} {tf}</span>
        {show ? <span>O <b style={{ color:c.text1 }}>{fmt(show.o)}</b></span> : null}
        {show ? <span>H <b style={{ color:c.up }}>{fmt(show.h)}</b></span> : null}
        {show ? <span>L <b style={{ color:c.down }}>{fmt(show.l)}</b></span> : null}
        {show ? <span>C <b style={{ color:show.c >= show.o ? c.up : c.down }}>{fmt(show.c)}</b></span> : null}
        {show && state.vol ? <span>Vol <b style={{ color:c.text1 }}>{fmtVol(show.v)}</b></span> : null}
      </div>
      <div style={{ position:"relative", width:"100%", height:height }}>
        <div ref={boxRef} style={{ position:"absolute", inset:0 }}/>
        <canvas ref={canvasRef} style={{ position:"absolute", inset:0, width:"100%", height:"100%", pointerEvents:"none" }}/>
        {state.loading ? <div style={{ position:"absolute", top:8, left:8, fontSize:11, color:c.text3 }}>Loading candles...</div> : null}
        {state.error ? <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center", textAlign:"center", padding:16, fontSize:12, color:c.text2 }}>{state.error}</div> : null}
      </div>
      <div style={{ display:"flex", flexWrap:"wrap", gap:"2px 10px", fontSize:10, color:c.text3, paddingTop:4 }}>
        <span>Lines: PDH / PDL previous day (amber), Res / Sup swing levels, POC most traded price</span>
        <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" style={{ color:c.text3 }}>Charts by TradingView</a>
        {state.source ? <span>{(state.source == "dhan" || state.source == "angelone") ? "NSE Market Data" : "Market data"}{state.at ? " \u00b7 updated " + state.at + " IST" : ""}{state.built && state.built != "native" ? ", built from smaller candles" : ""}</span> : null}
        {state.isIndex ? <span>Index has no volume, so no volume profile</span> : null}
      </div>
    </div>
  );
}
