import { useState, useEffect, useRef } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useStockSearch } from "../../market/instruments";
import { useFiiDii, fmtCr } from "../../state/fiiDiiFeed";
import { hubText } from "./homeHubLang";
import { moodBadge, breadthBadge, flowBadge, vixBadge } from "./homeHubModel";
import { NUMF, MONO, amber, flatYellow } from "./HomeUi";

// BreakoutPro - home/HomeIntelHeader.jsx
// Command bar at the top of the Market Intelligence Home (terminal look,
// Dec 17): one prompt-style search box over the full NSE instrument list
// (press "/" anywhere on Home to jump into it), the live IST clock, and 4
// market stat cells in the same row on laptop (2 x 2 on a phone):
//   Market Mood  - deterministic mood score (MarketMoodEngine), tap = Market Mood
//   NSE Breadth  - advancing vs declining NIFTY 50 stocks (/api/scanner-data)
//   FII/DII Flow - NSE daily cash report, net Rs crore, tap = FII / DII screen
//   India VIX    - level and band (Low under 13, Normal to 18, High above)
// Picking a stock opens its Range Intelligence view. Missing data -> "Data unavailable".
// props: mm (shared market feed), scan (useScannerData), onStock(sym),
//        setTab, compact (mobile)
// Rules: no backtick, no triple-equals, ASCII only.

function toneCol(c, tone){
  if(tone == "up") return c.up;
  if(tone == "down") return c.down;
  if(tone == "flat") return flatYellow(c);
  return c.text3;
}

function Badge(p){
  var c = useTheme().c;
  var col = toneCol(c, p.tone);
  return (
    <button type="button" onClick={p.onClick} title={p.title || p.label}
      style={{display:"flex",flexDirection:"column",alignItems:"flex-start",justifyContent:"center",gap:1,minWidth:0,padding:p.compact ? "5px 8px" : "4px 10px",background:c.bg,border:"1px solid "+c.border,borderLeft:"2px solid "+col,borderRadius:4,cursor:p.onClick ? "pointer" : "default",fontFamily:"inherit",textAlign:"left",color:c.text1,boxSizing:"border-box",width:"100%"}}>
      <span style={{fontSize:11,fontWeight:800,letterSpacing:0.5,color:c.text3,textTransform:"uppercase",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%"}}>{p.label}</span>
      <span style={{fontSize:p.compact ? 12 : 13,fontWeight:800,color:p.tone == "na" ? c.text3 : col,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%",...NUMF}}>{p.value}</span>
      {p.sub ? <span style={{fontSize:11,color:c.text2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%",...NUMF}}>{p.sub}</span> : null}
    </button>
  );
}

// Live IST clock (HH:MM:SS), ticks every second.
function istNow(){
  try{
    return new Date().toLocaleTimeString("en-GB", { timeZone:"Asia/Kolkata", hour12:false });
  }catch(e){ return ""; }
}
function IstClock(){
  var c = useTheme().c;
  var [t, setT] = useState(istNow());
  useEffect(function(){
    var id = setInterval(function(){ setT(istNow()); }, 1000);
    return function(){ clearInterval(id); };
  }, []);
  return (
    <div data-testid="home-ist-clock" title="India Standard Time" style={{display:"flex",flexDirection:"column",justifyContent:"center",padding:"0 4px",flexShrink:0}}>
      <span style={{fontSize:11,fontWeight:800,letterSpacing:0.5,color:c.text3}}>IST</span>
      <span style={{fontSize:14,fontWeight:800,color:amber(c),fontFamily:MONO,fontVariantNumeric:"tabular-nums"}}>{t}</span>
    </div>
  );
}

export default function HomeIntelHeader(props){
  var c = useTheme().c;
  var tx = hubText(useLang());
  var go = props.setTab || function(){};
  var onStock = props.onStock || function(){};
  var mm = props.mm || {};
  var scan = props.scan || {};
  var compact = !!props.compact;
  var [q, setQ] = useState("");
  var [focus, setFocus] = useState(false);
  var inputRef = useRef(null);
  // "/" focuses the search box (like a terminal command line), unless the
  // user is already typing in another field.
  useEffect(function(){
    function onKey(e){
      if(e.key != "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      var el = document.activeElement;
      var tag = el && el.tagName ? el.tagName.toLowerCase() : "";
      if(tag == "input" || tag == "textarea" || tag == "select" || (el && el.isContentEditable)) return;
      if(inputRef.current){ e.preventDefault(); inputRef.current.focus(); }
    }
    try{ window.addEventListener("keydown", onKey); }catch(e){}
    return function(){ try{ window.removeEventListener("keydown", onKey); }catch(e){} };
  }, []);
  var search = useStockSearch(q, 6);
  var hits = search.hits.filter(function(h){ return !h.index; });
  var fd = useFiiDii();

  var loading = !mm.data && mm.status == "loading";
  var md = moodBadge(mm.mood);
  var bd = breadthBadge(scan.breadth);
  var fl = flowBadge(fd);
  var vq = mm.data && mm.data.indices ? mm.data.indices.VIX : null;
  var vx = vixBadge(vq);
  var na = tx.na;

  function pick(sym){ setQ(""); setFocus(false); onStock(sym); }

  var badges = [
    { key:"mood", label:tx.mood, tone:md.tone, onClick:function(){ go("marketmood"); },
      value:md.key ? tx[md.key] : (loading ? tx.loading : na),
      sub:md.score != null ? tx.score + " " + md.score + "/100" : "" },
    { key:"breadth", label:tx.breadth, tone:bd.tone, onClick:function(){ go("heatmap"); },
      value:bd.total ? bd.adv + " " + tx.adv + " / " + bd.dec + " " + tx.dec : (scan.state == "loading" ? tx.loading : na),
      sub:bd.total ? tx.n50 : "" },
    { key:"flow", label:tx.flow, tone:fl.tone, onClick:function(){ go("fiidii"); },
      value:fl.fii != null || fl.dii != null ? "FII " + fmtCr(fl.fii, true) : (fd.state == "loading" || fd.state == "idle" ? tx.loading : na),
      sub:fl.fii != null || fl.dii != null ? "DII " + fmtCr(fl.dii, true) + " Cr" + (fl.date ? " | " + fl.date : "") : "" },
    { key:"vix", label:tx.vix, tone:vx.tone, onClick:function(){ go("marketmood"); },
      value:vx.ltp != null ? vx.ltp.toFixed(2) + " | " + tx[vx.band] : (loading ? tx.loading : na),
      sub:vx.chgPct != null ? (vx.chgPct > 0 ? "+" : "") + vx.chgPct.toFixed(2) + "%" : "" }
  ];

  var showList = focus && q.trim().length > 0;
  var list = null;
  if(showList){
    var inner;
    if(hits.length) inner = hits.map(function(h){
      return (
        <button key={h.sym} type="button" onMouseDown={function(e){ e.preventDefault(); pick(h.sym); }}
          style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,width:"100%",padding:"9px 12px",background:"none",border:"none",borderTop:"1px solid "+c.border,cursor:"pointer",fontFamily:"inherit",textAlign:"left",color:c.text1}}>
          <span style={{fontSize:13,fontWeight:800}}>{h.sym}</span>
          <span style={{fontSize:11,color:c.text2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",minWidth:0}}>{h.name || ""}</span>
        </button>
      );
    });
    else inner = <div style={{padding:"10px 12px",fontSize:12,color:c.text2}}>{search.ready ? tx.noMatch : tx.searching}</div>;
    list = <div style={{position:"absolute",left:0,right:0,top:"100%",marginTop:4,background:c.card,border:"1px solid "+c.border,borderRadius:4,overflow:"hidden",zIndex:30,boxShadow:"0 8px 24px rgba(0,0,0,0.18)"}}>{inner}</div>;
  }

  var searchBox = (
    <div style={{position:"relative",flex:compact ? "none" : "1 1 300px",minWidth:0,maxWidth:compact ? "none" : 460}}>
      <div style={{display:"flex",alignItems:"center",gap:8,background:c.bg,border:"1px solid "+(focus ? amber(c) : c.border),borderRadius:4,padding:"0 10px",height:compact ? 40 : 44}}>
        <span aria-hidden="true" style={{fontFamily:MONO,fontSize:14,fontWeight:800,color:amber(c)}}>&gt;</span>
        <input ref={inputRef} value={q} onChange={function(e){ setQ(e.target.value); }} onFocus={function(){ setFocus(true); }} onBlur={function(){ setFocus(false); }}
          onKeyDown={function(e){ if(e.key == "Enter" && hits.length){ e.preventDefault(); pick(hits[0].sym); } if(e.key == "Escape"){ setQ(""); } }}
          placeholder={tx.searchPh} aria-label={tx.searchTitle} title={tx.searchTitle}
          style={{flex:1,minWidth:0,background:"none",border:"none",outline:"none",fontSize:13,color:c.text1,fontFamily:"inherit"}}/>
        {!compact ? <span aria-hidden="true" style={{fontFamily:MONO,fontSize:11,fontWeight:800,color:c.text3,border:"1px solid "+c.border,borderRadius:3,padding:"0 5px",lineHeight:"16px"}}>/</span> : null}
      </div>
      {list}
    </div>
  );

  var cells = badges.map(function(b){ return <Badge key={b.key} label={b.label} value={b.value} sub={b.sub} tone={b.tone} onClick={b.onClick} compact={compact}/>; });

  return (
    <div data-testid="home-intel-header" style={{background:c.card,border:"1px solid "+c.border,borderRadius:6,padding:compact ? "8px" : "8px 10px",boxSizing:"border-box",width:"100%",minWidth:0,display:"flex",flexDirection:compact ? "column" : "row",alignItems:"stretch",gap:compact ? 8 : 10,flexWrap:compact ? "nowrap" : "wrap"}}>
      {compact ? searchBox : (
        <div style={{display:"flex",alignItems:"stretch",gap:10,flex:"1 1 420px",minWidth:0}}>
          <IstClock/>
          {searchBox}
        </div>
      )}
      <div style={{display:"grid",gridTemplateColumns:compact ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))",gap:compact ? 6 : 8,flex:compact ? "none" : "3 1 640px",minWidth:0}}>
        {cells}
      </div>
    </div>
  );
}
