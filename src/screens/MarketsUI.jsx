import { useState, useEffect } from "react";
import { changeText } from "../market/priceFormat.js";
import { useTheme } from "../theme/ThemeProvider";
import { useDensity } from "../theme/density";
import QuoteBadge from "../market/QuoteBadge";
// BreakoutPro - MarketsUI. Rows and the sector page for the Markets tab.
// Every number shown here is real: prices come from the shared quote store (src/market) or from
// /api/scanner-data (daily candles). A value that is missing shows "--" or "Data unavailable".
// Green/red only for market direction. Rules: no backtick, no triple-equals, ASCII.

export function fmtPrice(v){
  if(v==null || !isFinite(v)) return "--";
  return v.toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
}
// Dec 24 (his ask): one format everywhere: "\u25BC -194.20 (-0.76%)" (points worked out from the
// price when the feed sent only the %).
export function fmtChg(change, pct, price){ return changeText(change, pct, price); }

export function fmtPct(v){
  if(v==null || !isFinite(v)) return "--";
  return (v>0?"+":"")+v.toFixed(2)+"%";
}

function BackBtn(props) {
  var TH=useTheme().c;
  return (
    <button onClick={props.onClick} style={{background:"rgba(255,255,255,0.08)",border:"none",borderRadius:8,width:44,height:44,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",fontSize:16,color:TH.text1,flexShrink:0}}>&#8592;</button>
  );
}

// s: { sym, name, price, chgPct (signed, may be null), q (quote from the shared store, optional), note }
function StockRow(props) {
  var D=useDensity();
  var TH=useTheme().c;
  var BD=TH.border,T1=TH.text1,T2=TH.text2,T3=TH.text3;
  var s=props.s;
  var pct=s.chgPct;
  var col=pct==null?T2:(pct>0?TH.up:(pct<0?TH.down:T2));
  return (
    <div style={{display:"flex",alignItems:"center",gap:12,padding:D.on?"6px 12px":"10px 16px",borderBottom:"1px solid "+BD,cursor:"pointer",minWidth:0}} onClick={props.onClick}>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:12,fontWeight:700,color:T1}}>{s.sym}</div>
        <div style={{fontSize:11,color:T3,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{s.name||""}</div>
      </div>
      <div style={{textAlign:"right",minWidth:96}}>
        <div style={{fontFamily:"inherit",fontSize:12,fontWeight:800,color:s.price==null?T3:T1}}>{s.price==null?"--":fmtPrice(s.price)}</div>
        <div style={{fontSize:12,fontWeight:700,color:col,whiteSpace:"nowrap"}}>{fmtChg(s.chg,pct,s.price)}</div>
        {s.q ? <QuoteBadge quote={s.q} compact={true} size={10}/> : (s.note ? <div style={{fontSize:10,color:T3}}>{s.note}</div> : null)}
      </div>
      <span style={{color:T2,fontSize:14}}>&#8250;</span>
    </div>
  );
}

var STATUS_LABEL = { breakout:"Breakout", breakdown:"Below support", nearhigh:"Near high", nearlow:"Near low", range:"In range" };

// Sector page: main constituents of one NSE sector index from /api/scanner-data?sector=KEY
// (real daily candles). props.s = { sym, chgPct, chg1w, chg1m } from the scanner's sector list.
function SectorDetail(props) {
  var TH=useTheme().c;
  var DB=TH.bg,CB=TH.card,BD=TH.border,T1=TH.text1,T2=TH.text2,T3=TH.text3,WARN=TH.warn;
  var s=props.s;
  var [st,setSt]=useState({loading:true,data:null});
  useEffect(function(){
    var live=true;
    setSt({loading:true,data:null});
    fetch("/api/scanner-data?sector="+encodeURIComponent(s.sym))
      .then(function(r){ return r.json(); })
      .then(function(d){ if(live) setSt({loading:false,data:(d&&d.ok)?d:null}); })
      .catch(function(){ if(live) setSt({loading:false,data:null}); });
    return function(){ live=false; };
  },[s.sym]);
  var d=st.data;
  var rows=d&&d.stocks?d.stocks.slice().sort(function(a,b){ return (b.chgPct==null?-999:b.chgPct)-(a.chgPct==null?-999:a.chgPct); }):[];
  var idxPct=d&&d.index?d.index.chgPct:s.chgPct;
  var up=idxPct!=null&&idxPct>=0;
  return (
    <div style={{background:DB,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:24}}>
      <div style={{background:CB,padding:"12px 16px",borderBottom:"1px solid "+BD,display:"flex",alignItems:"center",gap:12}}>
        <BackBtn onClick={props.onBack}/>
        <div style={{flex:1}}>
          <div style={{fontSize:16,fontWeight:900,color:T1}}>NIFTY {s.sym}</div>
          <div style={{fontSize:12,color:T2}}>{d?(d.scanned+" of "+d.universe+" stocks with data"):(st.loading?"Loading...":"")}</div>
        </div>
        {idxPct!=null?(
          <div style={{fontSize:14,fontWeight:900,color:up?TH.up:TH.down,whiteSpace:"nowrap"}}>{fmtChg(d&&d.index?d.index.chg:null,idxPct,d&&d.index?d.index.ltp:null)}</div>
        ):null}
      </div>
      <div style={{padding:16}}>
        <div style={{background:CB,border:"1px solid "+BD,borderRadius:16,overflow:"hidden",marginBottom:12}}>
          {rows.length==0?(
            st.loading?<div style={{padding:24,textAlign:"center",color:T2,fontSize:12}}>Loading sector stocks...</div>:null
          ):rows.map(function(r){
            var col=r.chgPct==null?T2:(r.chgPct>0?TH.up:(r.chgPct<0?TH.down:T2));
            return (
              <div key={r.sym} onClick={function(){ if(props.onStock) props.onStock({sym:r.sym}); }} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 16px",borderBottom:"1px solid "+BD,cursor:props.onStock?"pointer":"default"}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:12,fontWeight:700,color:T1}}>{r.sym}</div>
                  <div style={{fontSize:11,color:T3}}>{STATUS_LABEL[r.status]||""}{r.volRatio!=null?" - Vol "+r.volRatio+"x avg":""}</div>
                </div>
                <div style={{textAlign:"right",minWidth:90}}>
                  <div style={{fontFamily:"inherit",fontSize:12,fontWeight:700,color:T1}}>{fmtPrice(r.ltp)}</div>
                  <div style={{fontSize:12,fontWeight:700,color:col,whiteSpace:"nowrap"}}>{fmtChg(r.chg,r.chgPct,r.ltp)}</div>
                </div>
              </div>
            );
          })}
        </div>
        {d&&rows.length?<div style={{fontSize:11,color:T3,marginBottom:12}}>Daily close {rows[0].date||""}. Status compares the close with the prior 15-session high / low.</div>:null}
        <div style={{background:"rgba(249,115,22,0.06)",border:"1px solid rgba(249,115,22,0.15)",borderRadius:10,padding:12}}>
          <div style={{fontSize:12,color:WARN}}>Educational only. Not investment advice.</div>
        </div>
      </div>
    </div>
  );
}

export { BackBtn, StockRow, SectorDetail };
