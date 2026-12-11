import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { modeText } from "./homeModeLang";
import { Section, num, pct, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeMoversCard.jsx
// Tabbed Top Gainers / Top Losers / Volume Shockers card with an F&O Only
// toggle, shared by Mobile and the Tablet/Laptop/Desktop Pro terminal.
// Data: scan.movers from /api/scanner-data (top 20 NIFTY 50 stocks, daily
// candles). Volume multiplier = latest volume / prior 15-session average.
// Every row has a 1-tap Scalp button that opens Scalper Mode on that stock.
// No data -> honest unavailable line. Nothing is estimated.
// props: scan, onScalp(sym), radius, mb
// Also exports MoverRow / chgText for the trader-mode panels.
// Rules: no backtick, no triple-equals, ASCII only.

export var VOL_SHOCK = 1.5; // same threshold as the scanner's volume spike

export function chgText(v){
  var ch = pct(v);
  return ch==null ? "--" : (ch>=0?"+":"")+ch.toFixed(2)+"%";
}

// One stock row: symbol, LTP, % change, volume x, optional extra, Scalp.
// props: r, onScalp, extra (node), compact
export function MoverRow(p){
  var c = useTheme().c;
  var r = p.r;
  var ch = pct(r.chgPct);
  var vr = r.volRatio;
  return (
    <div style={{display:"grid",gridTemplateColumns:p.compact?"1.3fr 1fr 0.9fr auto":"1.3fr 1fr 0.9fr 0.7fr auto",gap:6,alignItems:"center",padding:"4px 0",borderTop:"1px solid "+c.border,fontSize:11,...TNUM}}>
      <span style={{minWidth:0}}>
        <span style={{display:"block",fontWeight:800,color:c.text1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.sym}</span>
        {p.extra ? <span style={{display:"block",fontSize:9,fontWeight:700,color:c.text2,whiteSpace:"nowrap"}}>{p.extra}</span> : null}
      </span>
      <span style={{textAlign:"right",color:c.text1}}>{num(r.ltp,2)}</span>
      <span style={{textAlign:"right",fontWeight:700,color:ch==null?c.text2:(ch>=0?c.up:c.down)}}>{chgText(r.chgPct)}</span>
      {p.compact ? null : <span style={{textAlign:"right",fontWeight:700,color:vr!=null&&vr>=2?c.warn:c.text2}}>{vr!=null ? num(vr,1)+"x" : "--"}</span>}
      <button onClick={function(){ if(p.onScalp) p.onScalp(r.sym); }} style={{background:"none",border:"1px solid "+c.blue,borderRadius:6,padding:"3px 6px",fontSize:10,fontWeight:800,color:c.blue,cursor:"pointer",whiteSpace:"nowrap"}}>Scalp &#9889;</button>
    </div>
  );
}

export default function HomeMoversCard(props){
  var c = useTheme().c;
  var tx = modeText(useLang());
  var scan = props.scan || {state:"loading", movers:[]};
  var [tab, setTab] = useState("gain");
  var [fno, setFno] = useState(false);

  var list = (scan.movers || []).filter(function(r){
    return pct(r.chgPct)!=null && (!fno || r.fno);
  });
  var rows, empty;
  if(tab=="gain"){
    rows = list.filter(function(r){ return r.chgPct > 0; }).sort(function(a,b){ return b.chgPct - a.chgPct; });
    empty = tx.noneGain;
  } else if(tab=="lose"){
    rows = list.filter(function(r){ return r.chgPct < 0; }).sort(function(a,b){ return a.chgPct - b.chgPct; });
    empty = tx.noneLose;
  } else {
    rows = list.filter(function(r){ return r.volRatio!=null && r.volRatio>=VOL_SHOCK; }).sort(function(a,b){ return b.volRatio - a.volRatio; });
    empty = tx.noneVol;
  }
  rows = rows.slice(0, 5);

  var tabs = [["gain",tx.gainers],["lose",tx.losers],["vol",tx.shockers]];
  var fnoBtn = (
    <button onClick={function(){ setFno(!fno); }} aria-pressed={fno} style={{background:fno?c.blue:"none",border:"1px solid "+(fno?c.blue:c.border),borderRadius:14,padding:"2px 9px",fontSize:10,fontWeight:800,color:fno?"#FFFFFF":c.text2,cursor:"pointer",whiteSpace:"nowrap"}}>{tx.fnoOnly}</button>
  );

  var body;
  if(scan.state=="loading") body = <div style={{fontSize:11,color:c.text2,padding:"4px 0"}}>{tx.loading}</div>;
  else if(scan.state!="ok" || (scan.movers || []).length==0) body = <div style={{fontSize:11,color:c.text2,padding:"4px 0"}}>{tx.unavailable}</div>;
  else if(rows.length==0) body = <div style={{fontSize:11,color:c.text2,padding:"4px 0"}}>{empty}</div>;
  else body = (
    <div>
      <div style={{display:"grid",gridTemplateColumns:"1.3fr 1fr 0.9fr 0.7fr auto",gap:6,fontSize:9,fontWeight:800,color:c.text3,paddingBottom:3}}>
        <span>SYMBOL</span><span style={{textAlign:"right"}}>LTP</span><span style={{textAlign:"right"}}>CHG</span><span style={{textAlign:"right"}}>VOL</span><span style={{width:58}}></span>
      </div>
      {rows.map(function(r){ return <MoverRow key={r.sym} r={r} onScalp={props.onScalp}/>; })}
    </div>
  );

  return (
    <Section title={tx.moversTitle} right={fnoBtn} radius={props.radius} mb={props.mb}>
      <div role="tablist" style={{display:"flex",gap:4,marginBottom:6,overflowX:"auto"}}>
        {tabs.map(function(t){
          var on = tab==t[0];
          return <button key={t[0]} role="tab" aria-selected={on} onClick={function(){ setTab(t[0]); }} style={{flex:"1 0 auto",background:on?c.blueSoft:"none",border:"1px solid "+(on?c.blue:c.border),borderRadius:6,padding:"4px 8px",fontSize:10,fontWeight:800,color:on?c.blue:c.text2,cursor:"pointer",whiteSpace:"nowrap"}}>{t[1]}</button>;
        })}
      </div>
      {body}
      <div style={{fontSize:9,color:c.text3,marginTop:5,lineHeight:1.4}}>{tx.moversNote}</div>
    </Section>
  );
}
