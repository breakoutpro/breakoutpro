import { useTheme } from "../theme/ThemeProvider";
import { useScannerData } from "./home/hooks/useScannerData";
import { fmtNum, fmtPct } from "./PulseData";
// BreakoutPro - PulseIndexDetail.jsx
// Detail page for an index, opened from the AI Briefing indices line.
// idx is a live row from usePulseIndices (PulseData.jsx); prior-day levels
// come from the shared scanner store. Missing values show "--" or
// "Data unavailable" - nothing is drawn or estimated.
// Rules: no backticks, no triple-equals, ASCII only.

export default function PulseIndexDetail(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var T1=theme.c.text1, DB=theme.c.bg, CB=theme.c.card, CB2=theme.c.card2, BD=theme.c.border, G2=theme.c.up, R=theme.c.down, T2=theme.c.text2;

  var scan = useScannerData();
  var idx=props.idx;
  var onBack=props.onBack||function(){};
  if(!idx)return null;
  var col=idx.up==null?T1:(idx.up?G2:R);
  var lv = (scan.levels || []).filter(function(l){ return l.sym==idx.key; })[0] || null;

  var stats=[
    ["Open",fmtNum(idx.open)],
    ["Prev Close",fmtNum(idx.prevClose)],
    ["Change",idx.chg!=null ? (idx.chg>=0?"+":"")+fmtNum(idx.chg)+" pts" : "--"],
    ["Day High",fmtNum(idx.dayHigh)],
    ["Day Low",fmtNum(idx.dayLow)],
    ["Status",idx.status || "--"]
  ];

  return (
    <div style={{background:DB,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:40,color:T1}}>

      {/* HEADER */}
      <div style={{background:DB,padding:"12px 12px",borderBottom:"1px solid "+BD,position:"sticky",top:0,zIndex:10}}>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:10}}>
          <button onClick={onBack} style={{background:CB2,border:"1px solid "+BD,borderRadius:10,width:44,height:44,color:T1,fontSize:16,cursor:"pointer",flexShrink:0}}>&#8592;</button>
          <div style={{flex:1}}>
            <div style={{fontSize:18,fontWeight:900,color:T1}}>{idx.label}</div>
            <div style={{fontSize:12,color:T2,marginTop:4}}>{idx.desc}</div>
          </div>
        </div>
        {idx.ltp!=null ? (
          <div style={{display:"flex",alignItems:"flex-end",gap:12}}>
            <div style={{fontSize:30,fontWeight:900,color:col,fontFamily:"monospace",lineHeight:1}}>{fmtNum(idx.ltp)}</div>
            <div style={{paddingBottom:4,fontSize:14,fontWeight:800,color:col}}>{fmtPct(idx.pct)}</div>
          </div>
        ) : <div style={{fontSize:14,color:T2}}>Data unavailable</div>}
      </div>

      <div style={{padding:"12px 12px 0"}}>

        {/* STATS GRID */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:12}}>
          {stats.map(function(r){
            return (
              <div key={r[0]} style={{background:CB,border:"1px solid "+BD,borderRadius:14,padding:"10px 8px",textAlign:"center"}}>
                <div style={{fontSize:12,color:T2,marginBottom:4}}>{r[0]}</div>
                <div style={{fontSize:12,fontWeight:800,color:T1,fontFamily:"monospace"}}>{r[1]}</div>
              </div>
            );
          })}
        </div>

        {/* PRIOR-DAY LEVELS - real prior session, only for indices the scanner covers */}
        {lv ? (
          <div>
            <div style={{fontSize:14,fontWeight:800,color:T1,marginBottom:8}}>Prior-Day Levels ({lv.prevDate})</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:12}}>
              {[["High",lv.prevHigh],["Low",lv.prevLow],["Close",lv.prevClose]].map(function(r){
                return (
                  <div key={r[0]} style={{background:CB,border:"1px solid "+BD,borderRadius:12,padding:"10px 8px",textAlign:"center"}}>
                    <div style={{fontSize:12,color:T2,marginBottom:4}}>{r[0]}</div>
                    <div style={{fontSize:13,fontWeight:800,color:T1,fontFamily:"monospace"}}>{fmtNum(r[1])}</div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div style={{fontSize:12,color:theme.c.warn,lineHeight:1.7}}>Educational only. Not SEBI registered. Not investment advice.</div>
      </div>
    </div>
  );
}
