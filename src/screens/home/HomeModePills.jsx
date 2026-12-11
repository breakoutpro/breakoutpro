import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useHomePcr, pcrLabel } from "../../hooks/useHomePcr";
import { buildCprWatchlist, CPR_NARROW_PCT } from "../../utils/cprLevels";
import { modeText, fill } from "./homeModeLang";
import { num, pct, SENT_YELLOW, TNUM } from "./HomeUi";
import { MoverRow } from "./HomeMoversCard";
import { SwingPanel, LongTermPanel, MiniBlock } from "./HomeModePanels";

// BreakoutPro - home/HomeModePills.jsx
// 5 trader-style mode pills (Scalping / Options / Intraday / Swing /
// Long-Term) with one compact panel for the chosen mode. Shared by Mobile
// and the Tablet/Laptop/Desktop Pro terminal. The choice is remembered in
// localStorage (bp_home_mode).
//
// DATA (real only, honest unavailable otherwise):
//  - Scalping: pinned Scalper launch, CPR narrow from prior-day levels,
//    biggest % movers from the scan (no beta feed, so not called beta).
//  - Options:  OI PCR from the option-chain service (useHomePcr), OI Pulse
//    still coming soon, F&O stocks ranked by cash-market volume ratio.
//  - Intraday: count of 1D breakout setups, volume shockers 2x/3x/5x,
//    latest close above / below the prior session's high / low.
//  - Swing / Long-Term: see HomeModePanels.jsx.
// props: scan (useScannerData), onScalp(sym), setTab, wide, radius, mb
// Rules: no backtick, no triple-equals, ASCII only.

var MODES = ["scalp","options","intraday","swing","long"];
var STORE_KEY = "bp_home_mode";

function readMode(){
  try{ var m = localStorage.getItem(STORE_KEY); if(MODES.indexOf(m)>=0) return m; }catch(e){}
  return "scalp";
}

function ScalpPanel(p){
  var c = useTheme().c;
  var tx = p.tx, scan = p.scan;
  var cpr = buildCprWatchlist(scan.levels || []);
  var movers = (scan.movers || []).filter(function(r){ return pct(r.chgPct)!=null; }).slice().sort(function(a,b){
    return Math.abs(b.chgPct) - Math.abs(a.chgPct);
  }).slice(0, 4);
  var pinBtn = {flex:1,background:c.blue,border:"none",borderRadius:6,padding:"7px 6px",fontSize:11,fontWeight:800,color:"#FFFFFF",cursor:"pointer",whiteSpace:"nowrap"};
  return (
    <div style={{display:"grid",gridTemplateColumns:p.wide?"1fr 1fr 1.4fr":"1fr",gap:10}}>
      <MiniBlock title={tx.pinned}>
        <div style={{display:"flex",gap:6}}>
          <button onClick={function(){ p.onScalp("NIFTY"); }} style={pinBtn}>NIFTY &#9889;</button>
          <button onClick={function(){ p.onScalp("BANKNIFTY"); }} style={pinBtn}>BANK NIFTY &#9889;</button>
        </div>
      </MiniBlock>
      <MiniBlock title={"CPR Narrow (<"+CPR_NARROW_PCT.toFixed(2)+"%)"}>
        {scan.state=="loading" ? <div style={{fontSize:10,color:c.text2}}>{tx.loading}</div> : null}
        {scan.state!="loading" && cpr.rows.length==0 ? <div style={{fontSize:10,color:c.text2}}>{tx.unavailable}</div> : null}
        {scan.state!="loading" && cpr.mode=="fallback" ? <div style={{fontSize:9,color:c.text3,marginBottom:3}}>{tx.none} &middot; {tx.narrowest}</div> : null}
        <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
          {cpr.rows.slice(0,4).map(function(r){
            var narrow = r.width < CPR_NARROW_PCT;
            var col = narrow ? SENT_YELLOW : c.text2;
            return <button key={r.sym} onClick={function(){ p.onScalp(r.sym); }} style={{background:"none",border:"1px solid "+col,borderRadius:14,padding:"3px 8px",fontSize:10,fontWeight:800,color:col,cursor:"pointer",whiteSpace:"nowrap",...TNUM}}>{r.name} {r.width.toFixed(2)}%</button>;
          })}
        </div>
      </MiniBlock>
      <MiniBlock title={tx.bigMovers} note={tx.bigNote}>
        {movers.length==0 ? <div style={{fontSize:10,color:c.text2}}>{scan.state=="loading" ? tx.loading : tx.unavailable}</div> : null}
        {movers.map(function(r){ return <MoverRow key={r.sym} r={r} onScalp={p.onScalp} compact={true}/>; })}
      </MiniBlock>
    </div>
  );
}

function OptionsPanel(p){
  var c = useTheme().c;
  var tx = p.tx, scan = p.scan;
  var pcrs = useHomePcr();
  var fno = (scan.movers || []).filter(function(r){ return r.fno && r.volRatio!=null && pct(r.chgPct)!=null; });
  function byVol(a,b){ return b.volRatio - a.volRatio; }
  var ups = fno.filter(function(r){ return r.chgPct > 0; }).sort(byVol).slice(0,3);
  var dns = fno.filter(function(r){ return r.chgPct < 0; }).sort(byVol).slice(0,3);
  var words = {Bullish:[tx.bull,c.up], Bearish:[tx.bear,c.down], Neutral:[tx.neutral,SENT_YELLOW]};
  function list(rows){
    if(rows.length==0) return <div style={{fontSize:10,color:c.text2}}>{scan.state=="loading" ? tx.loading : (scan.state=="ok" ? tx.none : tx.unavailable)}</div>;
    return rows.map(function(r){ return <MoverRow key={r.sym} r={r} onScalp={p.onScalp}/>; });
  }
  return (
    <div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:6}}>
        {[["NIFTY","NIFTY"],["BANKNIFTY","BANK NIFTY"]].map(function(x){
          var v = pcrs[x[0]];
          var w = v ? words[pcrLabel(v.pcr)] : null;
          return (
            <div key={x[0]} style={{background:c.bg,border:"1px solid "+c.border,borderRadius:6,padding:"5px 8px",minWidth:0}}>
              <div style={{fontSize:9,fontWeight:800,color:c.text3,whiteSpace:"nowrap"}}>{x[1]} PCR (OI){v && v.stale ? <span> &middot; {tx.lastEod}</span> : null}</div>
              {v ? (
                <div style={{display:"flex",alignItems:"baseline",gap:6}}>
                  <span style={{fontSize:14,fontWeight:800,color:c.text1,...TNUM}}>{num(v.pcr,2)}</span>
                  <span style={{fontSize:10,fontWeight:800,color:w[1]}}>{w[0]}</span>
                </div>
              ) : <div style={{fontSize:10,color:c.text2}}>{tx.unavailable}</div>}
            </div>
          );
        })}
      </div>
      <div style={{fontSize:10,color:c.text2,marginBottom:6}}>{tx.oiLine}</div>
      <div style={{display:"grid",gridTemplateColumns:p.wide?"1fr 1fr":"1fr",gap:10}}>
        <MiniBlock title={tx.fnoVolUp} color={c.up}>{list(ups)}</MiniBlock>
        <MiniBlock title={tx.fnoVolDn} color={c.down}>{list(dns)}</MiniBlock>
      </div>
      <div style={{fontSize:9,color:c.text3,marginTop:4}}>{tx.optNote}</div>
    </div>
  );
}

function IntradayPanel(p){
  var c = useTheme().c;
  var tx = p.tx, scan = p.scan;
  var [vmin, setVmin] = useState(2);
  var mv = (scan.movers || []).filter(function(r){ return pct(r.chgPct)!=null; });
  var shock = mv.filter(function(r){ return r.volRatio!=null && r.volRatio>=vmin; }).sort(function(a,b){ return b.volRatio - a.volRatio; }).slice(0,4);
  var pdh = mv.filter(function(r){ return r.prevHigh!=null && r.ltp > r.prevHigh; }).sort(function(a,b){ return b.chgPct - a.chgPct; }).slice(0,4);
  var pdl = mv.filter(function(r){ return r.prevLow!=null && r.ltp < r.prevLow; }).sort(function(a,b){ return a.chgPct - b.chgPct; }).slice(0,4);
  function count(x){ return mv.filter(function(r){ return r.volRatio!=null && r.volRatio>=x; }).length; }
  function list(rows){
    if(rows.length==0) return <div style={{fontSize:10,color:c.text2}}>{scan.state=="loading" ? tx.loading : (scan.state=="ok" ? tx.none : tx.unavailable)}</div>;
    return rows.map(function(r){ return <MoverRow key={r.sym} r={r} onScalp={p.onScalp} compact={!p.wide}/>; });
  }
  return (
    <div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:6}}>
        <span style={{fontSize:11,fontWeight:700,color:c.text1}}>{scan.state=="ok" ? fill(tx.setupsLine, {n:scan.rows.length}) : (scan.state=="loading" ? tx.loading : tx.unavailable)}</span>
        <button onClick={function(){ p.setTab("breakoutscan"); }} style={{background:"none",border:"none",padding:0,fontSize:10,fontWeight:800,color:c.blue,cursor:"pointer",whiteSpace:"nowrap"}}>{tx.openScanner} &rarr;</button>
      </div>
      <div style={{display:"grid",gridTemplateColumns:p.wide?"1fr 1fr 1fr":"1fr",gap:10}}>
        <MiniBlock title={tx.shockers} color={c.warn} right={
          <span style={{display:"flex",gap:4}}>
            {[2,3,5].map(function(x){
              var on = vmin==x;
              return <button key={x} onClick={function(){ setVmin(x); }} aria-pressed={on} style={{background:on?c.blue:"none",border:"1px solid "+(on?c.blue:c.border),borderRadius:12,padding:"1px 7px",fontSize:9,fontWeight:800,color:on?"#FFFFFF":c.text2,cursor:"pointer",...TNUM}}>{x}x ({count(x)})</button>;
            })}
          </span>
        }>{list(shock)}</MiniBlock>
        <MiniBlock title={tx.pdhCross} color={c.up}>{list(pdh)}</MiniBlock>
        <MiniBlock title={tx.pdlCross} color={c.down}>{list(pdl)}</MiniBlock>
      </div>
      <div style={{fontSize:9,color:c.text3,marginTop:4,lineHeight:1.4}}>{tx.dayNote}</div>
    </div>
  );
}

export default function HomeModePills(props){
  var c = useTheme().c;
  var tx = modeText(useLang());
  var scan = props.scan || {state:"loading", rows:[], levels:[], movers:[], sectors:[]};
  var setTab = props.setTab || function(){};
  var onScalp = props.onScalp || function(){ setTab("scalper"); };
  var [mode, setMode] = useState(readMode());
  function pick(m){
    setMode(m);
    try{ localStorage.setItem(STORE_KEY, m); }catch(e){}
  }
  var labels = {scalp:tx.mScalp+" \u26a1", options:tx.mOptions, intraday:tx.mIntraday, swing:tx.mSwing, long:tx.mLong};
  var pp = {tx:tx, scan:scan, onScalp:onScalp, setTab:setTab, wide:props.wide};

  return (
    <div style={{marginBottom:props.mb==null?8:props.mb}}>
      <div role="tablist" style={{display:"flex",gap:6,overflowX:"auto",WebkitOverflowScrolling:"touch",paddingBottom:6}}>
        {MODES.map(function(m){
          var on = mode==m;
          return <button key={m} role="tab" aria-selected={on} onClick={function(){ pick(m); }} style={{flex:"0 0 auto",background:on?c.blue:c.card,border:"1px solid "+(on?c.blue:c.border),borderRadius:16,padding:"5px 12px",fontSize:11,fontWeight:800,color:on?"#FFFFFF":c.text2,cursor:"pointer",whiteSpace:"nowrap"}}>{labels[m]}</button>;
        })}
      </div>
      <div role="tabpanel" style={{background:c.card,border:"1px solid "+c.border,borderRadius:props.radius||8,padding:"8px 10px",boxSizing:"border-box",width:"100%",minWidth:0}}>
        {mode=="scalp" ? <ScalpPanel {...pp}/> : null}
        {mode=="options" ? <OptionsPanel {...pp}/> : null}
        {mode=="intraday" ? <IntradayPanel {...pp}/> : null}
        {mode=="swing" ? <SwingPanel {...pp}/> : null}
        {mode=="long" ? <LongTermPanel {...pp}/> : null}
      </div>
    </div>
  );
}
