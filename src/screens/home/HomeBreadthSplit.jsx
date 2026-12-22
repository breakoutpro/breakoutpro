import { useTheme } from "../../theme/ThemeProvider";
import { TNUM, num } from "./HomeUi";

// BreakoutPro - home/HomeBreadthSplit.jsx
// The split view that opens when the NSE Market Breadth bar is tapped:
// Advancing stocks on the left in green, Declining stocks on the right in
// red, each with LTP and % change, strongest move first. Unchanged stocks
// are listed in one line underneath.
// Data: the SAME movers list the breadth bar counts (shared live scanner
// store), so the counts and the lists always agree.
// props: movers, onStock(sym) (opens Range Intelligence), compact (phone)
// Rules: no backtick, no triple-equals, ASCII only.

export function splitBreadth(movers){
  var adv = [], dec = [], unch = [];
  (movers || []).forEach(function(m){
    if(!m || typeof m.chgPct != "number" || !isFinite(m.chgPct)) return;
    if(m.chgPct > 0) adv.push(m); else if(m.chgPct < 0) dec.push(m); else unch.push(m);
  });
  adv.sort(function(a, b){ return b.chgPct - a.chgPct; });
  dec.sort(function(a, b){ return a.chgPct - b.chgPct; });
  return { adv:adv, dec:dec, unch:unch };
}

function Col(p){
  var c = useTheme().c;
  return (
    <div style={{minWidth:0,background:p.tint,border:"1px solid "+p.col+"40",borderRadius:6,padding:"5px 7px"}}>
      <div style={{fontSize:10,fontWeight:900,color:p.col,marginBottom:3,letterSpacing:0.3}}>{p.title} ({p.list.length})</div>
      {p.list.length ? p.list.map(function(m){
        return (
          <button key={m.sym} type="button" onClick={function(e){ e.stopPropagation(); if(p.onStock) p.onStock(m.sym); }}
            style={{display:"grid",gridTemplateColumns:p.compact ? "minmax(0,1fr) auto" : "minmax(0,1fr) auto auto",gap:6,alignItems:"center",width:"100%",background:"none",border:"none",borderTop:"1px solid "+c.border,padding:"3px 0",cursor:"pointer",fontFamily:"inherit",textAlign:"left",color:c.text1,...TNUM}}>
            <span style={{fontSize:11,fontWeight:800,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{m.sym}{p.compact ? <span style={{display:"block",fontSize:10,fontWeight:600,color:c.text2}}>{num(m.ltp, 2)}</span> : null}</span>
            {p.compact ? null : <span style={{fontSize:11,color:c.text2,textAlign:"right"}}>{num(m.ltp, 2)}</span>}
            <span style={{fontSize:11,fontWeight:800,color:p.col,textAlign:"right",minWidth:52}}>{(m.chgPct > 0 ? "+" : "") + m.chgPct.toFixed(2) + "%"}</span>
          </button>
        );
      }) : <div style={{fontSize:10,color:c.text2,padding:"3px 0"}}>None in this session.</div>}
    </div>
  );
}

export default function HomeBreadthSplit(props){
  var c = useTheme().c;
  var s = splitBreadth(props.movers);
  return (
    <div data-testid="breadth-split" style={{marginTop:6}}>
      <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:6,maxHeight:props.compact ? 320 : 360,overflowY:"auto"}}>
        <Col title="ADVANCING" list={s.adv} col={c.up} tint="rgba(34,197,94,0.05)" compact={props.compact} onStock={props.onStock}/>
        <Col title="DECLINING" list={s.dec} col={c.down} tint="rgba(239,68,68,0.05)" compact={props.compact} onStock={props.onStock}/>
      </div>
      {s.unch.length ? <div style={{fontSize:10,color:c.text2,marginTop:4}}>Unchanged: {s.unch.map(function(m){ return m.sym; }).join(", ")}</div> : null}
      <div style={{fontSize:9,color:c.text3,marginTop:3}}>Tap a stock for Range Intelligence. Latest session vs previous close, daily candles.</div>
    </div>
  );
}
