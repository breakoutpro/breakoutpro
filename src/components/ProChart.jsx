import { useEffect, useRef, useState, memo } from "react";
import { createChart, CandlestickSeries, BarSeries, LineSeries, AreaSeries, HistogramSeries, CrosshairMode, LineStyle } from "lightweight-charts";
import { useTheme } from "../theme/ThemeProvider";
import { getMarketStatus } from "../utils/marketStatus";
import { INTRADAY_TF, previousDayLevels, swingLevels, volumeProfile } from "../market/proChartModel";
import { heikinAshi, STUDIES } from "../market/chartStudies";
import { barStep } from "../market/chartDrawings";
import { CHART_TIMEFRAMES, loadCandles, loadTick, isOptionKey, symbolLabel } from "../market/chartDatafeed";
import { applyTick, volumeDelta } from "../market/liveTick";
import { buildStudies, fillStudies } from "./chart/studySeries";
import { createDrawingsPrimitive } from "./chart/drawingsPrimitive";
import { useDrawings } from "./chart/useDrawings";
import ChartToolbar, { StudiesMenu, chipStyle } from "./chart/ChartToolbar";
import DrawToolbar from "./chart/DrawToolbar";
import QuickToggles from "./chart/QuickToggles";
import CompactChartBar, { IndicatorSheet } from "./chart/CompactChartBar";

// BreakoutPro - components/ProChart.jsx
// The one Pro chart of the app (Chart tab, Range Intelligence, Scalper), TradingView style, built on
// TradingView's free Lightweight Charts library (Apache 2.0).
//   Timeframes 1m 2m 3m 4m 5m 10m 15m 30m 1h 75m 125m 1D 1W; chart types candles, Heikin Ashi,
//   OHLC bars, line, area; full screen.
//   Drawing tools (components/chart): trend line, ray, horizontal / vertical line, rectangle,
//   fib retracement, measure; magnet, undo, delete; saved per symbol on this device.
//   Indicators (market/chartStudies.js): volume, EMA 20 / 50 / 200, VWAP, Bollinger, Supertrend,
//   daily CPR, RSI and MACD in their own panes. Volume profile with POC, PDH / PDL and swing levels.
// Candles: market/chartDatafeed.js (/api/market?action=procandles: Dhan, Angel One, backup feed).
// Intraday timeframes refresh every 20 s while the NSE session is open.
// props: symbol, tf (start timeframe), height (fixed height), fill (fill the parent's height,
//        drawing tools open), left (node shown before the timeframes), levels ([{ price, label, color }]
//        extra lines, e.g. CPR from Scalper), overlays ([{ key, points:[{ t, v }], color, dashed }]),
//        onTf(tf), onData(candles), quick (show the one-tap CPR / PDH-PDL / VWAP / EMA 20 / EMA 50 row)
// Dec 21: a caller level may carry group "cpr" or "pdhl". The CPR / PDH-PDL switches then show or
// hide those lines (prior-day values from daily data, right on every timeframe) and the chart's own
// candle-based CPR / PDH-PDL are not drawn, so a line never shows twice.
// Dec 21 (his ask): compact (phone Scalper Mode) = no card frame, ONE 38px tool row
// (CompactChartBar), indicators in a bottom sheet, and the OHLC line plus active indicator badges
// drawn over the top-left of the chart canvas (TradingView style), so the candles get the height.
//        legendExtra (node shown after OHLC in the overlay, e.g. day change %)
// Rules: no backtick, no triple-equals, ASCII only.

var IST = 19800;
var POLL_MS = 20000;
// Dec 22 (his ask): between candle reads the live price moves the last candle.
var TICK_MS = 3000;
var TF_KEY = "bp_prochart_tf";
var IND_KEY = "bp_prochart_ind";
var TYPE_KEY = "bp_prochart_type";
var DRAW_KEY = "bp_prochart_draw";
var DRAW_KEY_M = "bp_prochart_draw_m";

function store(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }
function read(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function loadInd(){
  try{ var o = JSON.parse(read(IND_KEY) || "null"); if(o && typeof o == "object"){ if(o.vol == null) o.vol = true; if(o.pdhl == null) o.pdhl = true; return o; } }catch(e){}
  return { vol:true, ema20:true, pdhl:true };
}
function hasGroup(levels, g){
  for(var i = 0; i < (levels || []).length; i++) if(levels[i] && levels[i].group == g) return true;
  return false;
}
// Studies to build: the chart's own CPR is left out while the caller gives prior-day CPR lines.
function studyInd(ind, levels){
  if(!ind.cpr || !hasGroup(levels, "cpr")) return ind;
  var o = Object.assign({}, ind); o.cpr = false; return o;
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

// Dec 22: every chart type shows the live horizontal price line and its
// price label on the right axis; both move with each live tick.
var LIVE_LINE = { lastValueVisible:true, priceLineVisible:true, priceLineWidth:1, priceLineStyle:LineStyle.Dashed };
function makeMain(chart, type, c){
  if(type == "bars") return chart.addSeries(BarSeries, Object.assign({ upColor:c.up, downColor:c.down, thinBars:false }, LIVE_LINE));
  if(type == "line") return chart.addSeries(LineSeries, Object.assign({ color:c.blue, lineWidth:2 }, LIVE_LINE));
  if(type == "area") return chart.addSeries(AreaSeries, Object.assign({ lineColor:c.blue, topColor:c.blueSoft, bottomColor:"rgba(0,0,0,0)", lineWidth:2 }, LIVE_LINE));
  return chart.addSeries(CandlestickSeries, Object.assign({ upColor:c.up, downColor:c.down, borderUpColor:c.up, borderDownColor:c.down, wickUpColor:c.up, wickDownColor:c.down }, LIVE_LINE));
}
function volBar(d){
  return { time:d.t + IST, value:d.v || 0, color:d.c >= d.o ? "rgba(34,197,94,0.45)" : "rgba(239,68,68,0.45)" };
}
function mainData(data, type){
  if(type == "line" || type == "area") return data.map(function(d){ return { time:d.t + IST, value:d.c }; });
  var src = type == "ha" ? heikinAshi(data) : data;
  return src.map(function(d){ return { time:d.t + IST, open:d.o, high:d.h, low:d.l, close:d.c }; });
}

function ProChart(props){
  var c = useTheme().c;
  var symbol = String(props.symbol || "").toUpperCase();
  var [tf, setTfState] = useState(function(){
    if(props.tf) return props.tf;
    var t = read(TF_KEY);
    return t && CHART_TIMEFRAMES.indexOf(t) >= 0 ? t : "5m";
  });
  var [type, setTypeState] = useState(function(){ return read(TYPE_KEY) || "candles"; });
  var [state, setState] = useState({ loading:true, error:null, source:null, isIndex:false, built:null });
  var [legend, setLegend] = useState(null);
  // Dec 29 (his ask): clean = the Home chart, candles + volume only (no EMA, PDH / PDL, volume
  // profile, swing Res / Sup or tool bar). The chart page keeps its own indicators untouched.
  var clean = !!props.clean;
  var [showProfile, setShowProfile] = useState(!clean);
  var [ind, setInd] = useState(function(){ return clean ? { vol:true } : loadInd(); });
  var [menu, setMenu] = useState(false);
  var [full, setFull] = useState(false);
  var compact = !!props.compact;
  var drawKey = compact ? DRAW_KEY_M : DRAW_KEY;
  var [drawOpen, setDrawOpenState] = useState(function(){ if(clean) return false; var v = read(drawKey); return v == null ? (!!props.fill && !compact) : v == "1"; });
  var boxRef = useRef(null), canvasRef = useRef(null);
  var primRef = useRef(null);
  if(!primRef.current) primRef.current = createDrawingsPrimitive();
  var ref = useRef({ chart:null, main:null, vol:null, lines:[], data:[], times:[], step:60, profileOn:!clean, ind:clean ? { vol:true } : loadInd(), st:{}, ov:[], vol0:false });
  var height = props.height || 380;
  // Latest render values for code that runs later (the 20 s refresh, chart callbacks).
  ref.current.type = type; ref.current.tf = tf; ref.current.c = c; ref.current.props = props;

  var dr = useDrawings({ symbol:symbol, prim:primRef.current, getCtx:function(){
    var r = ref.current; return { chart:r.chart, series:r.main, data:r.data, times:r.times, step:r.step };
  } });
  var drRef = useRef(dr);
  drRef.current = dr;

  function setTf(t){ setTfState(t); store(TF_KEY, t); if(props.onTf) props.onTf(t); }
  function setType(t){ setTypeState(t); store(TYPE_KEY, t); }
  function setDrawOpen(v){ setDrawOpenState(v); store(drawKey, v ? "1" : "0"); if(!v) dr.setTool("cursor"); }
  // Back to the latest candles at the normal zoom (compact bar's reset button).
  function resetView(){
    var r = ref.current;
    if(!r.chart) return;
    var n = r.data.length;
    if(!n){ r.chart.timeScale().fitContent(); return; }
    r.chart.priceScale("right").applyOptions({ autoScale:true });
    r.chart.timeScale().setVisibleLogicalRange({ from:Math.max(0, n - (INTRADAY_TF[r.tf] ? 90 : 120)), to:n + 6 });
  }

  // Create the chart once per theme and chart type.
  useEffect(function(){
    var el = boxRef.current;
    if(!el) return;
    var r = ref.current;
    var chart = createChart(el, {
      width:el.clientWidth || 340, height:el.clientHeight || height,
      // attributionLogo off: the floating logo sat on the candles (Dec 18). TradingView is credited
      // with a link under the chart instead, as its licence asks.
      layout:{ background:{ color:"transparent" }, textColor:c.text2, fontSize:12, fontFamily:"Inter, Arial, sans-serif", attributionLogo:false },
      grid:{ vertLines:{ color:c.border, style:LineStyle.Dotted }, horzLines:{ color:c.border, style:LineStyle.Dotted } },
      rightPriceScale:{ borderColor:c.border, scaleMargins:{ top:0.08, bottom:0.22 } },
      timeScale:{ borderColor:c.border, timeVisible:true, secondsVisible:false, rightOffset:6, barSpacing:7 },
      crosshair:{ mode:CrosshairMode.Normal },
      handleScroll:{ vertTouchDrag:false },
      localization:{ priceFormatter:function(p){ return fmt(p); } }
    });
    var main = makeMain(chart, type, c);
    var vol = chart.addSeries(HistogramSeries, { priceScaleId:"vol", priceFormat:{ type:"volume" }, lastValueVisible:false, priceLineVisible:false });
    chart.priceScale("vol").applyOptions({ scaleMargins:{ top:0.82, bottom:0 }, visible:false });
    main.attachPrimitive(primRef.current);
    primRef.current.set({ color:c.blue, text:c.text2, bg:c.card });
    r.chart = chart; r.main = main; r.vol = vol; r.lines = []; r.ov = [];
    r.st = buildStudies(chart, null, studyInd(r.ind, props.levels), c, el.clientHeight || height);

    function onMove(p){
      if(!p || !p.time || !p.seriesData){ setLegend(null); return; }
      var bar = p.seriesData.get(main), vb = p.seriesData.get(vol);
      if(!bar){ setLegend(null); return; }
      if(bar.open == null) bar = { open:bar.value, high:bar.value, low:bar.value, close:bar.value };
      setLegend({ o:bar.open, h:bar.high, l:bar.low, c:bar.close, v:vb ? vb.value : null, t:p.time });
    }
    function onClick(p){ drRef.current.onChartClick(p); }
    chart.subscribeCrosshairMove(onMove);
    chart.subscribeClick(onClick);
    chart.timeScale().subscribeVisibleLogicalRangeChange(drawProfile);
    var ro = typeof ResizeObserver != "undefined" ? new ResizeObserver(function(){
      chart.applyOptions({ width:el.clientWidth, height:el.clientHeight });
      drawProfile();
    }) : null;
    if(ro) ro.observe(el);
    if(r.data.length) apply(r.data, true);
    return function(){
      if(ro) ro.disconnect();
      chart.unsubscribeCrosshairMove(onMove);
      chart.unsubscribeClick(onClick);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(drawProfile);
      try{ main.detachPrimitive(primRef.current); }catch(e){}
      chart.remove();
      r.chart = null; r.main = null; r.vol = null; r.lines = []; r.st = {}; r.ov = [];
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.scheme, type]);

  // Horizontal volume profile, drawn on a canvas over the right side for the visible candles.
  function drawProfile(){
    var cv = canvasRef.current, r = ref.current;
    if(!cv || !r.chart || !r.main) return;
    var w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if(!r.profileOn || !r.data.length) return;
    var range = r.chart.timeScale().getVisibleLogicalRange();
    var from = range ? Math.max(0, Math.floor(range.from)) : 0;
    var to = range ? Math.min(r.data.length - 1, Math.ceil(range.to)) : r.data.length - 1;
    var vp = volumeProfile(r.data.slice(from, to + 1), 28);
    if(!vp) return;
    var scaleW = r.chart.priceScale("right").width() || 60;
    var maxW = Math.min(110, (w - scaleW) * 0.28);
    var right = w - scaleW - 2;
    vp.buckets.forEach(function(b, i){
      var y1 = r.main.priceToCoordinate(b.hi), y2 = r.main.priceToCoordinate(b.lo);
      if(y1 == null || y2 == null) return;
      var bw = vp.max ? (b.vol / vp.max) * maxW : 0;
      ctx.fillStyle = i == vp.poc ? "rgba(245,158,11,0.45)" : "rgba(59,130,246,0.22)";
      ctx.fillRect(right - bw, Math.min(y1, y2) + 0.5, bw, Math.max(1, Math.abs(y2 - y1) - 1));
    });
    var pocY = r.main.priceToCoordinate((vp.buckets[vp.poc].hi + vp.buckets[vp.poc].lo) / 2);
    if(pocY != null){
      ctx.fillStyle = "rgba(245,158,11,0.95)";
      ctx.font = "10px Inter, Arial, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("POC", right - 2, pocY - 3);
    }
  }

  // Support / resistance + caller's extra lines.
  function drawLevels(data){
    var r = ref.current, c = r.c, tf = r.tf;
    if(!r.main) return;
    r.lines.forEach(function(l){ try{ r.main.removePriceLine(l); }catch(e){} });
    r.lines = [];
    if(!data.length) return;
    var ltp = data[data.length - 1].c;
    function add(price, title, color, style, width){
      if(price == null || !isFinite(price)) return;
      r.lines.push(r.main.createPriceLine({ price:price, color:color, lineWidth:width || 1, lineStyle:style, axisLabelVisible:true, title:title }));
    }
    if(r.props.clean) return;
    var lv = r.props.levels || [];
    if(INTRADAY_TF[tf] && r.ind.pdhl && !hasGroup(lv, "pdhl")){
      var pd = previousDayLevels(data);
      if(pd){ add(pd.high, "PDH", "#F59E0B", LineStyle.Dashed, 2); add(pd.low, "PDL", "#F59E0B", LineStyle.Dashed, 2); }
    }
    var sw = swingLevels(data, ltp);
    sw.resistance.forEach(function(l, i){ add(l.price, "Res " + (i + 1), c.down, LineStyle.LargeDashed); });
    sw.support.forEach(function(l, i){ add(l.price, "Sup " + (i + 1), c.up, LineStyle.LargeDashed); });
    lv.forEach(function(l){
      if(l.group == "cpr" && !r.ind.cpr) return;
      if(l.group == "pdhl" && !r.ind.pdhl) return;
      add(l.price, l.label || "", l.color || c.blue, LineStyle.Dashed, 2);
    });
  }

  // Caller's overlay lines (the Gann tool on the Chart tab).
  function drawOverlays(){
    var r = ref.current, c = r.c;
    if(!r.chart) return;
    r.ov.forEach(function(s){ try{ r.chart.removeSeries(s); }catch(e){} });
    r.ov = [];
    (r.props.overlays || []).forEach(function(o){
      var pts = (o.points || []).filter(function(p){ return p && p.v != null && isFinite(p.v); });
      if(!pts.length) return;
      var s = r.chart.addSeries(LineSeries, { color:o.color || c.blue, lineWidth:2, lineStyle:o.dashed ? LineStyle.Dashed : LineStyle.Solid,
        lastValueVisible:true, priceLineVisible:false, crosshairMarkerVisible:false, title:o.label || "" });
      s.setData(pts.map(function(p){ return { time:p.t + IST, value:Math.round(p.v * 100) / 100 }; }));
      r.ov.push(s);
    });
  }

  function apply(data, fresh){
    var r = ref.current, c = r.c, tf = r.tf, type = r.type;
    if(!r.main) return;
    var ms = mainData(data, type);
    var vs = data.map(volBar);
    var old = r.data;
    var sameStart = !fresh && old.length && data.length && old[0].t == data[0].t && data.length - old.length >= 0 && data.length - old.length <= 2 && type != "ha";
    if(sameStart){
      for(var i = Math.max(0, old.length - 1); i < data.length; i++){ r.main.update(ms[i]); r.vol.update(vs[i]); }
    } else {
      r.main.setData(ms); r.vol.setData(vs);
      if(fresh){
        var n = data.length;
        r.chart.timeScale().setVisibleLogicalRange({ from:Math.max(0, n - (INTRADAY_TF[tf] ? 90 : 120)), to:n + 6 });
      }
    }
    r.data = data;
    r.times = data.map(function(d){ return d.t; });
    r.step = barStep(r.times);
    r.vol.applyOptions({ visible:!!(r.ind.vol && r.vol0) });
    fillStudies(r.st, data, c, !!INTRADAY_TF[tf], !!r.vol0);
    drawLevels(data);
    drawOverlays();
    primRef.current.set({ times:r.times, step:r.step });
    drawProfile();
  }

  // Load candles on symbol / timeframe change, then refresh intraday while the market is open.
  useEffect(function(){
    if(!symbol) return;
    var live = true, timer = null;
    setState(function(s){ return Object.assign({}, s, { loading:true, error:null }); });
    function load(fresh){
      return loadCandles(symbol, tf).then(function(d){
        if(!live) return;
        if(!d.ok){
          if(fresh){
            ref.current.data = []; ref.current.times = [];
            setState({ loading:false, error:"Chart data unavailable for " + symbolLabel(symbol) + " right now.", source:null, isIndex:false, built:null });
          }
          return;
        }
        ref.current.vol0 = !!d.volumeAvailable;
        apply(d.candles, fresh);
        if(ref.current.props.onData) ref.current.props.onData(d.candles);
        setState({ loading:false, error:null, source:d.source, isIndex:!!d.isIndex, expiry:d.expiry, built:d.built, vol:!!d.volumeAvailable, at:clockIst(Date.now()) });
      }).catch(function(){ if(live && fresh) setState({ loading:false, error:"Chart data unavailable right now.", source:null, isIndex:false, built:null }); });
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
  }, [symbol, tf]);

  // Dec 22: live price tick every 3 s while the market is open (intraday only).
  // Each tick moves the active candle's close, high and low, its volume bar
  // (shares traded since the last tick, from the day's total volume) and the
  // live price line; a new candle starts when its time comes.
  var [, setTickAt] = useState(0);
  useEffect(function(){
    if(!symbol || !INTRADAY_TF[tf] || isOptionKey(symbol)) return;
    var live = true, busy = false, dayVol = null;
    var id = setInterval(function(){
      if(busy) return;
      if(typeof document != "undefined" && document.hidden) return;
      if(getMarketStatus().status != "open") return;
      var r = ref.current;
      if(!r.main || !r.data.length || r.type == "ha") return;
      busy = true;
      loadTick(symbol).then(function(q){
        if(!live || !q.ok) return;
        var r2 = ref.current;
        if(!r2.main || !r2.data.length || r2.tf != tf) return;
        var add = volumeDelta(dayVol, q.volume);
        if(typeof q.volume == "number") dayVol = q.volume;
        var res = applyTick(r2.data, tf, q.price, q.asOf, add);
        if(!res) return;
        var bar = res.data[res.data.length - 1];
        r2.main.update(mainData([bar], r2.type)[0]);
        if(r2.vol) r2.vol.update(volBar(bar));
        r2.data = res.data;
        if(res.kind == "new"){
          r2.times = res.data.map(function(d){ return d.t; });
          r2.step = barStep(r2.times);
          primRef.current.set({ times:r2.times, step:r2.step });
        }
        setTickAt(Date.now());
      }).catch(function(){}).then(function(){ busy = false; });
    }, TICK_MS);
    return function(){ live = false; clearInterval(id); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, tf]);

  useEffect(function(){ ref.current.profileOn = showProfile; drawProfile(); }, [showProfile]);
  useEffect(function(){
    var r = ref.current;
    r.ind = ind;
    // The clean Home chart never saves its (empty) indicator set over the chart page's choice.
    if(!clean) store(IND_KEY, JSON.stringify(ind));
    if(!r.chart) return;
    r.st = buildStudies(r.chart, r.st, studyInd(ind, props.levels), c, boxRef.current ? boxRef.current.clientHeight : height);
    if(r.vol) r.vol.applyOptions({ visible:!!(ind.vol && r.vol0) });
    fillStudies(r.st, r.data, c, !!INTRADAY_TF[tf], !!r.vol0);
    if(r.data.length) drawLevels(r.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(ind)]);
  useEffect(function(){
    var r = ref.current;
    if(r.chart && ind.cpr){
      r.st = buildStudies(r.chart, r.st, studyInd(ind, props.levels), c, boxRef.current ? boxRef.current.clientHeight : height);
      fillStudies(r.st, r.data, c, !!INTRADAY_TF[tf], !!r.vol0);
    }
    if(r.data.length) drawLevels(r.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(props.levels || [])]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(function(){ drawOverlays(); }, [props.overlays]);

  // Keyboard on laptops: Esc leaves a tool / full screen, Delete removes the selected drawing.
  useEffect(function(){
    function onKey(e){
      var tag = e.target && e.target.tagName;
      if(tag == "INPUT" || tag == "TEXTAREA" || tag == "SELECT") return;
      if(e.key == "Escape"){ if(drRef.current.tool != "cursor" || drRef.current.selected) drRef.current.cancel(); else setFull(false); }
      if((e.key == "Delete" || e.key == "Backspace") && drRef.current.selected){ e.preventDefault(); drRef.current.removeSelected(); }
    }
    window.addEventListener("keydown", onKey);
    return function(){ window.removeEventListener("keydown", onKey); };
  }, []);

  function toggleInd(k){ setInd(function(o){ var n = Object.assign({}, o); n[k] = !o[k]; return n; }); }
  var intraday = !!INTRADAY_TF[tf];
  function note(k){
    if(k == "vwap" && (!intraday || state.isIndex)) return "Needs intraday candles with volume";
    if(k == "cpr" && !intraday && !hasGroup(props.levels, "cpr")) return "Shows on intraday timeframes";
    if(k == "pdhl" && !intraday && !hasGroup(props.levels, "pdhl")) return "Shows on intraday timeframes";
    if((k == "ema20" || k == "ema50") && ref.current.data.length && ref.current.data.length < (k == "ema20" ? 20 : 50)) return "Needs more candles";
    if(k == "vol" && state.isIndex) return "Index has no volume";
    return null;
  }

  var last = ref.current.data.length ? ref.current.data[ref.current.data.length - 1] : null;
  var show = legend || (last ? { o:last.o, h:last.h, l:last.l, c:last.c, v:last.v } : null);
  var active = STUDIES.filter(function(s){ return ind[s.key]; });
  var stretch = full || props.fill;
  var tool = dr.tool != "cursor" ? dr.tool : null;

  var wrap = full
    ? { position:"fixed", inset:0, zIndex:9000, background:c.bg, padding:compact ? 0 : "8px 8px 6px", display:"flex", flexDirection:"column" }
    : compact
      ? { background:c.bg, display:"flex", flexDirection:"column", flex:1, minHeight:0, boxSizing:"border-box" }
      : { background:c.card, border:"1px solid " + c.border, borderRadius:12, padding:"8px 8px 6px", marginBottom:props.fill ? 0 : 12,
          display:"flex", flexDirection:"column", flex:props.fill ? 1 : "none", minHeight:props.fill ? 0 : "auto", boxSizing:"border-box" };

  var ohlc = [
    <span key="s" style={{ fontWeight:900, color:c.text1 }}>{symbolLabel(symbol)} {tf}{state.expiry ? " \u00b7 exp " + state.expiry : ""}</span>,
    show ? <span key="o">O <b style={{ color:c.text1 }}>{fmt(show.o)}</b></span> : null,
    show ? <span key="h">H <b style={{ color:c.up }}>{fmt(show.h)}</b></span> : null,
    show ? <span key="l">L <b style={{ color:c.down }}>{fmt(show.l)}</b></span> : null,
    show ? <span key="c">C <b style={{ color:show.c >= show.o ? c.up : c.down }}>{fmt(show.c)}</b></span> : null,
    show && state.vol && ind.vol ? <span key="v">Vol <b style={{ color:c.text1 }}>{fmtVol(show.v)}</b></span> : null
  ];
  function badge(key, label, color, onClick){
    return (
      <button key={key} type="button" onClick={onClick} title={"Remove " + label} aria-label={"Remove " + label}
        style={compact
          ? { display:"inline-flex", alignItems:"center", gap:4, padding:"1px 6px", minHeight:20, fontSize:10, fontWeight:700, borderRadius:6, cursor:"pointer",
              fontFamily:"inherit", border:"1px solid " + c.border, background:c.card, color:c.text2, opacity:0.88, pointerEvents:"auto" }
          : Object.assign(chipStyle(c, false), { padding:"2px 6px", minHeight:22, fontSize:10, display:"inline-flex", gap:4, alignItems:"center" })}>
        <span style={{ width:8, height:3, borderRadius:2, background:color }}></span>{label} x
      </button>
    );
  }
  var badges = active.filter(function(s){ return s.key != "vol"; }).map(function(s){ return badge(s.key, s.label, s.color, function(){ toggleInd(s.key); }); });
  if(compact && ind.pdhl) badges.unshift(badge("pdhl", "PDH/PDL", "#F59E0B", function(){ toggleInd("pdhl"); }));
  if(compact && showProfile) badges.push(badge("vp", "VP", "rgba(245,158,11,0.95)", function(){ setShowProfile(false); }));

  return (
    <div data-testid="pro-chart" style={wrap}>
      {clean ? null : compact ? (
        <CompactChartBar c={c} tfs={CHART_TIMEFRAMES} tf={tf} setTf={setTf} type={type} setType={setType}
          onIndicators={function(){ setMenu(!menu); }} sheetOpen={menu} indCount={active.length}
          drawOpen={drawOpen} setDrawOpen={setDrawOpen} onReset={resetView} full={full} setFull={setFull}/>
      ) : (
        <ChartToolbar c={c} left={props.left} tfs={CHART_TIMEFRAMES} tf={tf} setTf={setTf} type={type} setType={setType}
          onIndicators={function(){ setMenu(!menu); }} menuOpen={menu} indCount={active.length}
          vp={showProfile} setVp={setShowProfile} drawOpen={drawOpen} setDrawOpen={setDrawOpen} full={full} setFull={setFull}/>
      )}
      {props.quick && !compact ? <QuickToggles c={c} ind={ind} toggle={toggleInd} note={note}/> : null}
      {compact ? null : (
        <div data-testid="pro-chart-legend" style={{ display:"flex", flexWrap:"wrap", gap:"2px 10px", fontSize:11, color:c.text2, minHeight:16, padding:"0 2px 4px", alignItems:"center" }}>
          {ohlc}
          {badges}
        </div>
      )}
      <div style={{ display:"flex", flex:stretch ? 1 : "none", minHeight:0, height:stretch ? "auto" : height }}>
        {drawOpen ? <DrawToolbar c={c} dr={dr}/> : null}
        <div style={{ position:"relative", flex:1, minWidth:0 }}>
          <div ref={boxRef} style={{ position:"absolute", inset:0 }}/>
          <canvas ref={canvasRef} style={{ position:"absolute", inset:0, width:"100%", height:"100%", pointerEvents:"none" }}/>
          <div ref={dr.overlay.ref} onPointerDown={dr.overlay.onPointerDown} onPointerMove={dr.overlay.onPointerMove}
            onPointerUp={dr.overlay.onPointerUp} onPointerCancel={dr.overlay.onPointerCancel}
            style={{ position:"absolute", inset:0, pointerEvents:dr.active ? "auto" : "none", touchAction:dr.active ? "none" : "auto", cursor:tool ? "crosshair" : "default" }}/>
          {compact ? (
            <div data-testid="pro-chart-legend" style={{ position:"absolute", top:4, left:6, right:66, zIndex:3, pointerEvents:"none", fontSize:11, lineHeight:1.35, color:c.text2 }}>
              <div style={{ display:"flex", flexWrap:"wrap", gap:"0 8px", alignItems:"center", opacity:0.92, fontVariantNumeric:"tabular-nums" }}>
                {ohlc}
                {props.legendExtra || null}
              </div>
              {badges.length && !clean ? <div style={{ display:"flex", flexWrap:"wrap", gap:4, marginTop:3 }}>{badges}</div> : null}
            </div>
          ) : null}
          {tool ? <div style={{ position:"absolute", top:compact ? 50 : 6, left:8, zIndex:4, fontSize:11, color:c.blue, background:c.card, border:"1px solid " + c.border, borderRadius:8, padding:"3px 8px", pointerEvents:"none" }}>
            {tool == "hline" || tool == "vline" ? "Tap the chart to place it" : "Tap two points, or press and drag"}</div> : null}
          {menu && !compact ? <StudiesMenu c={c} ind={ind} toggle={toggleInd} note={note} onClose={function(){ setMenu(false); }}/> : null}
          {state.loading ? <div style={{ position:"absolute", top:compact ? 40 : 8, right:70, fontSize:11, color:c.text3 }}>Loading candles...</div> : null}
          {state.error ? <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center", textAlign:"center", padding:16, fontSize:12, color:c.text2 }}>{state.error}</div> : null}
        </div>
      </div>
      {compact ? (
        <div style={{ display:"flex", gap:8, fontSize:9, color:c.text3, padding:"2px 6px", whiteSpace:"nowrap", overflow:"hidden", flexShrink:0 }}>
          <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" style={{ color:c.text3 }}>Charts by TradingView</a>
          {state.source ? <span>{(state.source == "dhan" || state.source == "angelone") ? "NSE Market Data" : "Market data"}{state.at ? " \u00b7 " + state.at + " IST" : ""}</span> : null}
          {clean ? null : <span>PDH / PDL amber, Res / Sup swing, POC most traded</span>}
        </div>
      ) : (
        <div style={{ display:"flex", flexWrap:"wrap", gap:"2px 10px", fontSize:10, color:c.text3, paddingTop:4 }}>
          <span>Lines: PDH / PDL previous day (amber), Res / Sup swing levels, POC most traded price. Educational only, not advice.</span>
          <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" style={{ color:c.text3 }}>Charts by TradingView</a>
          {state.source ? <span>{(state.source == "dhan" || state.source == "angelone") ? "NSE Market Data" : "Market data"}{state.at ? " \u00b7 updated " + state.at + " IST" : ""}{state.built && state.built != "native" ? ", built from smaller candles" : ""}</span> : null}
          {state.isIndex ? <span>Index has no volume, so no volume profile</span> : null}
        </div>
      )}
      {compact && menu ? <IndicatorSheet c={c} ind={ind} toggle={toggleInd} note={note} vp={showProfile} setVp={setShowProfile} onClose={function(){ setMenu(false); }}/> : null}
    </div>
  );
}

// Dec 22 (speed): the chart re-renders only when what it draws changes.
// Callbacks (onData, onTf) are read through ref.current.props when used and
// the parents pass state setters, so a new function alone is no reason to
// re-render; levels / overlays are compared by value.
function sameChartProps(a, b){
  for(var k in Object.assign({}, a, b)){
    var x = a[k], y = b[k];
    if(x == y) continue;
    if(typeof x == "function" && typeof y == "function") continue;
    if(k == "levels" || k == "overlays"){
      try{ if(JSON.stringify(x || null) == JSON.stringify(y || null)) continue; }catch(e){}
    }
    return false;
  }
  return true;
}

export default memo(ProChart, sameChartProps);
