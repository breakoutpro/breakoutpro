import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { Section, Chip, num, pct, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeMobileSetups.jsx
// Mobile "Today's Breakout Setups" from /api/scanner-data (DAILY candles).
// Scalp opens Scalper Mode on that exact stock via props.onScalp(sym).
// props: scan (useScannerData), onScalp(sym), setTab
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeMobileSetups(props){
  var c = useTheme().c;
  var GREEN = c.up, RED = c.down, WARN = c.warn, BLUE = c.blue;
  var scan = props.scan;
  var setTab = props.setTab || function(){};
  var onScalp = props.onScalp || function(){ setTab("scalper"); };
  var [tfNote, setTfNote] = useState(false);
  var [volMin, setVolMin] = useState(0);

  var rows = scan.rows.filter(function(r){
    return volMin<=0 || (r.volRatio!=null && r.volRatio>=volMin);
  }).sort(function(a,b){
    var av = a.volRatio==null ? -1 : a.volRatio;
    var bv = b.volRatio==null ? -1 : b.volRatio;
    return bv - av;
  }).slice(0,6);

  function tagOf(r){
    var tg = r.tags || [];
    if(tg.indexOf("breakout")>=0) return {label:"1D Breakout", col:GREEN};
    if(tg.indexOf("breakdown")>=0) return {label:"1D Breakdown", col:RED};
    return {label:"Volume Spike", col:WARN};
  }

  return (
    <Section title="Today's Breakout Setups" right={<Chip text="DAILY SCAN" color={c.text2}/>}>
      <div style={{display:"flex",gap:6,marginBottom:6}}>
        <button onClick={function(){setTfNote(true);}} style={{flex:1,background:"none",border:"1px dashed "+c.border,borderRadius:6,padding:"5px 4px",fontSize:11,fontWeight:700,color:c.text3,cursor:"pointer"}}>15m Intraday</button>
        <button style={{flex:1,background:BLUE,border:"1px solid "+BLUE,borderRadius:6,padding:"5px 4px",fontSize:11,fontWeight:800,color:"#FFFFFF",cursor:"default"}}>1D Positional</button>
      </div>
      {tfNote ? <div style={{fontSize:10,color:c.text2,marginBottom:6,lineHeight:1.4}}>15m setups need an intraday data feed, which is not connected. Showing verified daily scans only.</div> : null}
      <div style={{display:"flex",gap:5,marginBottom:6}}>
        {[[0,"All"],[2,"2x"],[3,"3x"],[5,"5x"]].map(function(v){
          var on = volMin==v[0];
          return <button key={v[1]} onClick={function(){setVolMin(v[0]);}} style={{flex:1,background:on?BLUE:"none",border:"1px solid "+(on?BLUE:c.border),borderRadius:14,padding:"3px 0",fontSize:10,fontWeight:800,color:on?"#FFFFFF":c.text2,cursor:"pointer"}}>{v[1]=="All"?"All":"Vol "+v[1]}</button>;
        })}
      </div>
      {scan.state=="loading" ? <div style={{fontSize:11,color:c.text2,padding:"6px 0"}}>Scanning...</div> : null}
      {scan.state=="error" ? <div style={{fontSize:11,color:c.text2,padding:"6px 0"}}>Data unavailable right now.</div> : null}
      {scan.state=="ok" && rows.length==0 ? <div style={{fontSize:11,color:c.text2,padding:"6px 0"}}>{volMin>0 ? "No stocks with "+volMin+"x+ volume today." : "No breakout setups in today's scan."}</div> : null}
      {rows.map(function(r){
        var tg = tagOf(r);
        var ch = pct(r.chgPct);
        return (
          <div key={r.sym} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",borderTop:"1px solid "+c.border}}>
            <div style={{minWidth:0,flex:1}}>
              <div style={{display:"flex",alignItems:"center",gap:6}}>
                <span style={{fontSize:13,fontWeight:800,color:c.text1}}>{r.sym}</span>
                <Chip text={tg.label} color={tg.col}/>
              </div>
              <div style={{fontSize:10,color:c.text2,marginTop:2,...TNUM}}>
                LTP {num(r.ltp,2)} &middot; <span style={{color:ch==null?c.text2:(ch>=0?GREEN:RED),fontWeight:700}}>{ch==null?"--":(ch>=0?"+":"")+ch.toFixed(2)+"%"}</span> &middot; Vol <span style={{color:r.volRatio!=null&&r.volRatio>=2?WARN:c.text2,fontWeight:700}}>{r.volRatio!=null ? num(r.volRatio,1)+"x" : "--"}</span>
              </div>
            </div>
            <button onClick={function(){onScalp(r.sym);}} style={{background:"none",border:"1px solid "+BLUE,borderRadius:6,padding:"5px 8px",fontSize:11,fontWeight:800,color:BLUE,cursor:"pointer",flexShrink:0}}>Scalp &#9889;</button>
          </div>
        );
      })}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:4}}>
        <span style={{fontSize:9,color:c.text3}}>Scalp opens Scalper Mode on that stock.</span>
        <button onClick={function(){setTab("breakoutscan");}} style={{background:"none",border:"none",fontSize:10,fontWeight:800,color:BLUE,cursor:"pointer",padding:0}}>Full scanner &rarr;</button>
      </div>
    </Section>
  );
}
