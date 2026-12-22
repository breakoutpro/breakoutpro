import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useStockSearch } from "../market/instruments";
import { useQuotes } from "../market/useQuotes";
import QuoteBadge from "../market/QuoteBadge";
import { getLang } from "../i18n/translations";
import { useSmartWatch, addSmart, removeSmart } from "../hooks/useSmartWatch";
import UpgradeModal from "../components/UpgradeModal";
import ProChart from "../components/ProChart";
import { Card, CapTag, SectorTags, RangeBox, LevelCounter, SummaryCard, UNAVAILABLE, rs } from "./range/RangeParts";

// BreakoutPro - StockRange.jsx
// Range Intelligence (Dec 22, his ask): the one stock view, opened from the top search, Scanner,
// Breakouts, Home, Markets, Sector and every other stock tap. It replaced the old 360 view.
//   1. Header and sector context: symbol, company, live LTP and % change, Large / Mid / Small cap
//      tag, "Sector: Nifty Pharma" style badge (NSE sector index, else Yahoo's sector)
//   2. 3-month range analyzer: 90-day high, low, range %, a bar with the price inside the box and
//      a status badge (Tight Range-Bound / Range-Bound / Near Breakout / Trending)
//   3. Price rejection and bounce counter at the key resistance and support zones
//   4. Plain-language summary with a one-tap Telugu / Hindi / English selector
// The Pro chart stays one tap away ("Show chart"), off by default, to keep the screen clear.
// Data: /api/market?action=profile (Yahoo daily candles, delayed) and the shared live quote store.
// Missing data shows "Data unavailable", never a made-up number. Data only, not advice.
// Rules: no backtick, no triple-equals, ASCII only.

function Picker(props){
  var c = useTheme().c;
  var [q, setQ] = useState("");
  var hits = useStockSearch(q, 8).hits;
  var typed = q.trim().toUpperCase();
  return (
    <Card title="Open any NSE stock">
      <input value={q} autoFocus onChange={function(e){ setQ(e.target.value); }} placeholder="Search any NSE stock, e.g. SUNPHARMA"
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

function startLang(){
  var l = "en";
  try{ l = getLang(); }catch(e){}
  return l == "te" || l == "hi" ? l : "en";
}

export default function StockRange(props){
  var c = useTheme().c;
  var [stock, setStock] = useState(props.stock || null);
  var [prof, setProf] = useState({ loading:false, data:null, error:false });
  var [lang, setLang] = useState(startLang);
  var [chart, setChart] = useState(false);
  var [modal, setModal] = useState(false);
  var [note, setNote] = useState("");
  var smart = useSmartWatch();
  var sym = stock && stock.sym;
  var live = useQuotes(sym ? [sym] : []).quotes[sym] || null;

  useEffect(function(){ if(props.stock && props.stock.sym != sym) setStock(props.stock); }, [props.stock]);

  useEffect(function(){
    if(!sym) return;
    var on = true;
    setProf({ loading:true, data:null, error:false });
    setChart(false); setNote("");
    fetch("/api/market?action=profile&symbol=" + encodeURIComponent(sym))
      .then(function(r){ return r.json(); })
      .then(function(d){ if(on) setProf({ loading:false, data:d && d.ok ? d : null, error:!(d && d.ok) }); })
      .catch(function(){ if(on) setProf({ loading:false, data:null, error:true }); });
    return function(){ on = false; };
  }, [sym]);

  var watching = sym && smart.indexOf(sym) >= 0;
  function toggleWatch(){
    if(!sym) return;
    if(watching){ removeSmart(sym); setNote(sym + " removed from the Smart Watchlist Bot."); return; }
    var r = addSmart(sym, props.isPrem);
    if(r.ok) setNote(sym + " added. The bot will alert candle patterns and breakouts in market hours.");
    else if(r.reason == "limit") setModal(true);
  }

  var d = prof.data;
  var range = d && d.range3m;
  var livePx = live && typeof live.price == "number" ? live.price : null;
  var ltp = livePx != null ? livePx : (d ? d.ltp : null);
  var chg = live && typeof live.changePct == "number" ? live.changePct :
            (livePx != null && live && typeof live.prevClose == "number" && live.prevClose > 0 ? ((livePx - live.prevClose) / live.prevClose) * 100 : (d ? d.chgPct : null));
  var hasChg = typeof chg == "number" && isFinite(chg);
  var up = hasChg ? chg >= 0 : true;

  return (
    <div style={{ background:c.bg, minHeight:"100vh", padding:"12px 12px 90px", color:c.text1, maxWidth:900, margin:"0 auto", boxSizing:"border-box" }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
        <button onClick={props.onBack} aria-label="Back" style={{ background:c.card, border:"1px solid " + c.border, borderRadius:10, width:36, height:36, color:c.text1, fontSize:18, cursor:"pointer" }}>&#8249;</button>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:11, color:c.blue, fontWeight:900, letterSpacing:1 }}>RANGE INTELLIGENCE</div>
          <div style={{ fontSize:13, color:c.text2, fontWeight:700 }}>{sym ? "3-month range, key levels, plain summary" : "Pick a stock"}</div>
        </div>
        {sym ? <button onClick={function(){ setStock(null); setProf({ loading:false, data:null, error:false }); }} style={{ background:"none", border:"1px solid " + c.border, borderRadius:10, padding:"7px 10px", color:c.text2, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>Change</button> : null}
      </div>

      {!sym ? <Picker onPick={setStock}/> : null}

      {sym ? <Card>
        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:10 }}>
          <div style={{ minWidth:0 }}>
            <div style={{ fontSize:22, fontWeight:900, letterSpacing:0.3 }}>{sym}</div>
            <div style={{ fontSize:12, color:c.text2, fontWeight:700, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{(d && d.name) || stock.name || (prof.loading ? "..." : "Company name: " + UNAVAILABLE)}</div>
          </div>
          <div style={{ textAlign:"right", flexShrink:0 }}>
            <div style={{ fontSize:22, fontWeight:900 }}>{ltp != null ? rs(ltp) : (prof.loading ? "..." : UNAVAILABLE)}</div>
            {hasChg ? <div style={{ fontSize:13, fontWeight:900, color:up ? c.up : c.down }}>{up ? "+" : ""}{chg.toFixed(2)}%</div> : null}
          </div>
        </div>
        <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginTop:10 }}>
          <CapTag cap={d && d.capCategory}/>
          <SectorTags sector={d && d.sector}/>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:8, flexWrap:"wrap" }}>
          {livePx != null ? <QuoteBadge quote={live} size={10}/> : <span style={{ fontSize:10, color:c.text3 }}>{d ? "Market data" : (prof.error ? "Price data did not load. Try again in a minute." : "Loading...")}</span>}
          {d && d.capCategory ? <span style={{ fontSize:10, color:c.text3 }}>Cap tag from market cap {d.marketCapText || ""} (approx. cut-offs)</span> : null}
        </div>
        <button onClick={toggleWatch}
          style={{ marginTop:10, width:"100%", background:watching ? "transparent" : c.blue, border:"1px solid " + c.blue, borderRadius:10, padding:"10px", color:watching ? c.blue : "#FFFFFF", fontWeight:800, fontSize:13, cursor:"pointer", fontFamily:"inherit" }}>
          {watching ? "Watching in AI Alert Bot \u2022 Remove" : "+ Add to Smart Watchlist Bot"}
        </button>
        {note ? <div style={{ fontSize:11, color:c.text2, marginTop:6 }}>{note}</div> : null}
      </Card> : null}

      {sym ? <Card title="3-Month Range Bound Analyzer"><RangeBox range={range} loading={prof.loading}/></Card> : null}

      {sym ? <Card title="Price Rejection & Bounce Counter"><LevelCounter range={range} loading={prof.loading}/></Card> : null}

      {sym ? <SummaryCard range={range} sym={sym} lang={lang} onLang={setLang} loading={prof.loading}/> : null}

      {sym ? <div style={{ marginBottom:12 }}>
        <button onClick={function(){ setChart(!chart); }} aria-expanded={chart}
          style={{ width:"100%", background:"none", border:"1px solid " + c.border, borderRadius:10, padding:"10px", color:c.text2, fontWeight:800, fontSize:13, cursor:"pointer", fontFamily:"inherit" }}>{chart ? "Hide chart" : "Show chart"}</button>
        {chart ? <div style={{ marginTop:10 }}><ProChart symbol={sym} height={340} quick={true}/></div> : null}
      </div> : null}

      <div style={{ fontSize:10, color:c.text3, textAlign:"center", lineHeight:1.5, padding:"0 8px" }}>Educational only. Not SEBI registered. Not investment advice. Past price data, the decision is yours.</div>

      <UpgradeModal open={modal} symbol={sym} onClose={function(){ setModal(false); }} onPlans={function(){ setModal(false); if(props.setTab) props.setTab("sub"); }}/>
    </div>
  );
}
