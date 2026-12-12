import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { Section, Chip, num, pct, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeSetupsCard.jsx
// "Today's Breakout Setups" for the Pro terminal Home (moved out of
// ProHomeTerminal.jsx unchanged so that file stays small). Rows come from
// the shared live scanner store (/api/scanner-data, daily candles).
// props: scan, onScalp(sym), setTab, rows (max rows)
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

export default function HomeSetupsCard(props){
  var c = useTheme().c;
  var BD = c.border, BLUE = c.blue, GREEN = c.up, RED = c.down, WARN = c.warn;
  var T1 = c.text1, T2 = c.text2, T3 = c.text3;
  var scan = props.scan;
  var onScalp = props.onScalp;
  var setTab = props.setTab || function(){};
  var [tfNote, setTfNote] = useState(false);
  var [volMin, setVolMin] = useState(0);
  function byVol(a,b){
    var av = a.volRatio==null ? -1 : a.volRatio;
    var bv = b.volRatio==null ? -1 : b.volRatio;
    return bv - av;
  }
  function hasTag(r,t){ return (r.tags||[]).indexOf(t)>=0; }
  var setups = scan.rows.filter(function(r){
    return volMin<=0 || (r.volRatio!=null && r.volRatio>=volMin);
  }).sort(byVol).slice(0, props.rows || 8);
  function tagOf(r){
    if(hasTag(r,"breakout")) return {label:"1D Breakout", col:GREEN};
    if(hasTag(r,"breakdown")) return {label:"1D Breakdown", col:RED};
    return {label:"Volume Spike", col:WARN};
  }
  var rowCols = "1.1fr 1.2fr 1fr 0.8fr 0.7fr auto";
  return (
    <Section title="Today's Breakout Setups" right={<Chip text="DAILY SCAN" color={T2}/>} radius={6} mb={0}>
      <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:6,flexWrap:"wrap"}}>
        <div style={{display:"flex",gap:6}}>
          <button onClick={function(){setTfNote(true);}} style={{background:"none",border:"1px dashed "+BD,borderRadius:6,padding:"4px 10px",fontSize:11,fontWeight:700,color:T3,cursor:"pointer"}}>15m Intraday</button>
          <button style={{background:BLUE,border:"1px solid "+BLUE,borderRadius:6,padding:"4px 10px",fontSize:11,fontWeight:800,color:"#FFFFFF",cursor:"default"}}>1D Positional</button>
        </div>
        <div style={{display:"flex",gap:5,marginLeft:"auto"}}>
          {[[0,"All"],[2,"2x"],[3,"3x"],[5,"5x"]].map(function(v){
            var on = volMin==v[0];
            return <button key={v[1]} onClick={function(){setVolMin(v[0]);}} style={{background:on?BLUE:"none",border:"1px solid "+(on?BLUE:BD),borderRadius:14,padding:"3px 10px",fontSize:10,fontWeight:800,color:on?"#FFFFFF":T2,cursor:"pointer"}}>{v[1]=="All" ? "All" : "Vol "+v[1]}</button>;
          })}
        </div>
      </div>
      {tfNote ? <div style={{fontSize:10,color:T2,marginBottom:6,lineHeight:1.4}}>15m setups need an intraday data feed, which is not connected. Showing verified daily scans only.</div> : null}
      {scan.state=="loading" ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>Scanning...</div> : null}
      {scan.state=="error" ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>Data unavailable right now.</div> : null}
      {scan.state=="ok" && setups.length==0 ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>{volMin>0 ? "No stocks with "+volMin+"x+ volume today." : "No breakout setups in today's scan."}</div> : null}
      {setups.length>0 ? (
        <div style={{display:"grid",gridTemplateColumns:rowCols,gap:8,fontSize:9,fontWeight:800,color:T3,padding:"0 0 3px"}}>
          <span>SYMBOL</span><span>SETUP</span><span style={{textAlign:"right"}}>LTP</span><span style={{textAlign:"right"}}>CHG</span><span style={{textAlign:"right"}}>VOL</span><span style={{width:62}}></span>
        </div>
      ) : null}
      {setups.map(function(r){
        var tg = tagOf(r);
        var ch = pct(r.chgPct);
        return (
          <div key={r.sym} style={{display:"grid",gridTemplateColumns:rowCols,gap:8,alignItems:"center",padding:"4px 0",borderTop:"1px solid "+BD,fontSize:12,...TNUM}}>
            <span style={{fontWeight:800,color:T1}}>{r.sym}</span>
            <span><Chip text={tg.label} color={tg.col}/></span>
            <span style={{textAlign:"right",color:T1}}>{num(r.ltp,2)}</span>
            <span style={{textAlign:"right",fontWeight:700,color:ch==null?T2:(ch>=0?GREEN:RED)}}>{ch==null?"--":(ch>=0?"+":"")+ch.toFixed(2)+"%"}</span>
            <span style={{textAlign:"right",fontWeight:700,color:r.volRatio!=null&&r.volRatio>=2?WARN:T2}}>{r.volRatio!=null ? num(r.volRatio,1)+"x" : "--"}</span>
            <button onClick={function(){onScalp(r.sym);}} style={{width:62,background:"none",border:"1px solid "+BLUE,borderRadius:6,padding:"3px 0",fontSize:10,fontWeight:800,color:BLUE,cursor:"pointer"}}>Scalp &#9889;</button>
          </div>
        );
      })}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:5}}>
        <span style={{fontSize:9,color:T3}}>Scalp opens Scalper Mode on that stock.</span>
        <button onClick={function(){setTab("scan");}} style={{background:"none",border:"none",fontSize:10,fontWeight:800,color:BLUE,cursor:"pointer",padding:0}}>Full scanner &rarr;</button>
      </div>
    </Section>
  );
}
