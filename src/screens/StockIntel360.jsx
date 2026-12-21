import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useStockSearch } from "../market/instruments";
import { useSmartWatch, addSmart, removeSmart } from "../hooks/useSmartWatch";
import UpgradeModal from "../components/UpgradeModal";
import ProChart from "../components/ProChart";
import { Card, Stat, Grid2, CapBadge, RangeBar, Zones, NewsList, fmtPrice, fmtDay, fmtMonth, UNAVAILABLE } from "./StockIntel360Parts";
import { normalizeSymbol, loadScalperData } from "../state/scalperLevels";
import StockOptionsPulse from "./stock/StockOptionsPulse";
import StockHealth from "./stock/StockHealth";
import { priorDayLines } from "./stock/stockPulseModel.js";

// BreakoutPro - StockIntel360.jsx
// 360 Complete Stock Intelligence view, opened when any stock is tapped.
//   Cap and fundamentals: market cap, Large / Mid / Small cap badge, IPO listing date
//   Key price milestones: all-time high / low, 52-week high / low
//   Auto price rejection zones and high-demand support zones, floor pivots
//   Stock-only news feed
//   Pro candlestick chart (components/ProChart.jsx): 1m to 1W, volume, volume profile, levels
// Dec 21 (his ask, TradingView + Sensibull + Screener on one screen): top, the chart with one-tap
// CPR, PDH/PDL, VWAP, EMA 20 / 50 chips (prior-day CPR and PDH / PDL from daily data); middle,
// Options Pulse (max pain, PCR, highest Put / Call OI strikes); then the 30-Second Fundamental
// Health box (cap bucket, ROE, debt / equity, promoter / FII holding change). It replaces the old
// cap card, whose IPO date was never available.
// Data: /api/market?action=profile (Yahoo Finance, delayed; market cap falls back to Google
// Finance) and /api/news?sym= (free RSS). Missing values show "Data unavailable".
// Rules: no backtick, no triple-equals, ASCII only.

function Picker(props){
  var c = useTheme().c;
  var [q, setQ] = useState("");
  var hits = useStockSearch(q, 8).hits;
  var typed = q.trim().toUpperCase();
  return (
    <Card title="Open any NSE stock">
      <input value={q} onChange={function(e){ setQ(e.target.value); }} placeholder="Search any NSE stock, e.g. MOTHERSON"
        style={{ width:"100%", boxSizing:"border-box", background:c.bg, border:"1px solid " + c.border, borderRadius:10, padding:"12px", color:c.text1, fontSize:14, fontFamily:"inherit", outline:"none" }}/>
      {hits.map(function(s){
        return <div key={s.sym} onClick={function(){ props.onPick({ sym:s.sym, name:s.name }); }}
          style={{ padding:"10px 4px", borderBottom:"1px solid " + c.border, cursor:"pointer" }}>
          <span style={{ fontWeight:900, color:c.text1 }}>{s.sym}</span> <span style={{ color:c.text2, fontSize:12 }}>{s.name}</span>
        </div>;
      })}
      {typed && /^[A-Z0-9&-]{2,20}$/.test(typed) && !hits.length ? <div onClick={function(){ props.onPick({ sym:typed, name:null }); }}
        style={{ padding:"10px 4px", color:c.blue, fontWeight:800, cursor:"pointer" }}>Open {typed}</div> : null}
    </Card>
  );
}

export default function StockIntel360(props){
  var c = useTheme().c;
  var [stock, setStock] = useState(props.stock || null);
  var [prof, setProf] = useState({ loading:false, data:null, error:false });
  var [news, setNews] = useState({ loading:false, items:[], error:false });
  var [modal, setModal] = useState(false);
  var [note, setNote] = useState("");
  var [daily, setDaily] = useState(null);
  var smart = useSmartWatch();
  var sym = stock && stock.sym;

  useEffect(function(){
    if(!sym) return;
    var live = true;
    setProf({ loading:true, data:null, error:false });
    setNews({ loading:true, items:[], error:false });
    fetch("/api/market?action=profile&symbol=" + encodeURIComponent(sym))
      .then(function(r){ return r.json(); })
      .then(function(d){ if(live) setProf({ loading:false, data:d && d.ok ? d : null, error:!(d && d.ok) }); })
      .catch(function(){ if(live) setProf({ loading:false, data:null, error:true }); });
    var nm = stock.name || "";
    fetch("/api/news?sym=" + encodeURIComponent(sym) + (nm ? "&name=" + encodeURIComponent(nm) : ""))
      .then(function(r){ return r.json(); })
      .then(function(d){ if(live) setNews({ loading:false, items:d && d.ok && Array.isArray(d.items) ? d.items : [], error:!(d && d.ok) && !(d && d.reason == "no_items") }); })
      .catch(function(){ if(live) setNews({ loading:false, items:[], error:true }); });
    return function(){ live = false; };
  }, [sym]);

  // Prior-day CPR and high / low for the chart's CPR and PDH/PDL chips (same data as Scalper Mode).
  useEffect(function(){
    if(!sym) return;
    var live = true;
    setDaily(null);
    loadScalperData(normalizeSymbol(sym)).then(function(r){ if(live) setDaily(r && r.daily ? r.daily : null); }).catch(function(){});
    return function(){ live = false; };
  }, [sym]);

  // Once the profile gives the full company name, use it for a better news search.
  useEffect(function(){
    var d = prof.data;
    if(!d || !d.name || (stock && stock.name)) return;
    var live = true;
    fetch("/api/news?sym=" + encodeURIComponent(d.sym) + "&name=" + encodeURIComponent(d.name))
      .then(function(r){ return r.json(); })
      .then(function(j){ if(live && j && j.ok && Array.isArray(j.items) && j.items.length) setNews({ loading:false, items:j.items, error:false }); })
      .catch(function(){});
    return function(){ live = false; };
  }, [prof.data]);

  var watching = sym && smart.indexOf(sym) >= 0;
  function toggleWatch(){
    if(!sym) return;
    if(watching){ removeSmart(sym); setNote(sym + " removed from the Smart Watchlist Bot."); return; }
    var r = addSmart(sym, props.isPrem);
    if(r.ok) setNote(sym + " added. The bot will alert candle patterns and breakouts in market hours.");
    else if(r.reason == "limit") setModal(true);
  }

  var d = prof.data;
  var up = d && typeof d.chgPct == "number" ? d.chgPct >= 0 : true;

  return (
    <div style={{ background:c.bg, minHeight:"100vh", padding:"12px 12px 90px", color:c.text1 }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
        <button onClick={props.onBack} aria-label="Back" style={{ background:c.card, border:"1px solid " + c.border, borderRadius:10, width:36, height:36, color:c.text1, fontSize:18, cursor:"pointer" }}>&#8249;</button>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:11, color:c.blue, fontWeight:900, letterSpacing:1 }}>360&deg; STOCK INTELLIGENCE</div>
          <div style={{ fontSize:18, fontWeight:900, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{sym || "Pick a stock"}</div>
        </div>
        {sym ? <button onClick={function(){ setStock(null); setProf({ loading:false, data:null, error:false }); }} style={{ background:"none", border:"1px solid " + c.border, borderRadius:10, padding:"7px 10px", color:c.text2, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>Change</button> : null}
      </div>

      {!sym ? <Picker onPick={setStock}/> : null}

      {sym ? <Card>
        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:10 }}>
          <div style={{ minWidth:0 }}>
            <div style={{ fontSize:13, color:c.text2, fontWeight:700 }}>{(d && d.name) || stock.name || sym}</div>
            <div style={{ fontSize:26, fontWeight:900, marginTop:4 }}>{d ? fmtPrice(d.ltp) : (prof.loading ? "..." : UNAVAILABLE)}</div>
            {d && typeof d.chgPct == "number" ? <div style={{ fontSize:13, fontWeight:900, color:up ? c.up : c.down }}>{up ? "+" : ""}{d.chgPct}% vs prev close {fmtPrice(d.prevClose)}</div> : null}
          </div>
          <CapBadge cap={d && d.capCategory}/>
        </div>
        <div style={{ fontSize:10, color:c.text3, marginTop:8 }}>{d ? ((d.exchange || "NSE") + " \u2022 Market data \u2022 as of " + new Date(d.asOf).toLocaleString("en-IN", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" })) : (prof.error ? "Price data did not load. Try again in a minute." : "Loading...")}</div>
        <button onClick={toggleWatch}
          style={{ marginTop:12, width:"100%", background:watching ? "transparent" : c.blue, border:"1px solid " + c.blue, borderRadius:10, padding:"11px", color:watching ? c.blue : "#FFFFFF", fontWeight:800, fontSize:13, cursor:"pointer", fontFamily:"inherit" }}>
          {watching ? "Watching in AI Alert Bot \u2022 Remove" : "+ Add to Smart Watchlist Bot"}
        </button>
        {note ? <div style={{ fontSize:11, color:c.text2, marginTop:6 }}>{note}</div> : null}
      </Card> : null}

      {sym ? <ProChart symbol={sym} height={360} quick={true} levels={priorDayLines(daily, c)}/> : null}

      {sym ? <StockOptionsPulse sym={sym}/> : null}

      {sym && !normalizeSymbol(sym).index ? <StockHealth sym={sym} profile={d}/> : null}

      {sym ? <Card title="Key Price Milestones">
        <Grid2>
          <Stat label="All-Time High" value={d && d.allTime && fmtPrice(d.allTime.high)} color={c.up} sub={d && d.allTime ? fmtMonth(d.allTime.highOn) : null}/>
          <Stat label="All-Time Low" value={d && d.allTime && fmtPrice(d.allTime.low)} color={c.down} sub={d && d.allTime ? fmtMonth(d.allTime.lowOn) + " (split-adjusted)" : null}/>
          <Stat label="52-Week High" value={d && d.week52 && fmtPrice(d.week52.high)} color={c.up} sub={d && d.week52 ? fmtDay(d.week52.highOn) : null}/>
          <Stat label="52-Week Low" value={d && d.week52 && fmtPrice(d.week52.low)} color={c.down} sub={d && d.week52 ? fmtDay(d.week52.lowOn) : null}/>
        </Grid2>
        {d && d.week52 ? <RangeBar low={d.week52.low} high={d.week52.high} value={d.ltp}/> : null}
      </Card> : null}

      {sym ? <Card title="Support & Rejection Zones">
        {prof.loading ? <div style={{ fontSize:12, color:c.text2 }}>Finding zones...</div> : <Zones zones={d && d.zones} ltp={d && d.ltp}/>}
        {d && d.pivots ? <div style={{ marginTop:12 }}>
          <div style={{ fontSize:11, fontWeight:900, color:c.text2, letterSpacing:0.6, marginBottom:6 }}>FLOOR PIVOTS ({d.pivots.basis})</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(5, 1fr)", gap:4 }}>
            {[["S2", d.pivots.s2, c.up], ["S1", d.pivots.s1, c.up], ["P", d.pivots.p, c.text1], ["R1", d.pivots.r1, c.down], ["R2", d.pivots.r2, c.down]].map(function(x){
              return <div key={x[0]} style={{ background:c.bg, border:"1px solid " + c.border, borderRadius:8, padding:"6px 2px", textAlign:"center" }}>
                <div style={{ fontSize:9, color:c.text3, fontWeight:800 }}>{x[0]}</div>
                <div style={{ fontSize:11, fontWeight:900, color:x[2] }}>{typeof x[1] == "number" ? x[1].toFixed(1) : "-"}</div>
              </div>;
            })}
          </div>
        </div> : null}
      </Card> : null}

      {sym ? <Card title={"News: " + sym}><NewsList state={news}/></Card> : null}

      <div style={{ fontSize:10, color:c.text3, textAlign:"center", lineHeight:1.5, padding:"0 8px" }}>Educational only. Not SEBI registered. Not investment advice.</div>

      <UpgradeModal open={modal} symbol={sym} onClose={function(){ setModal(false); }} onPlans={function(){ setModal(false); if(props.setTab) props.setTab("sub"); }}/>
    </div>
  );
}
