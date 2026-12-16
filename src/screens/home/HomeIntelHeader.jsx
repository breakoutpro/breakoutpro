import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useStockSearch } from "../../market/instruments";
import { useFiiDii, fmtCr } from "../../state/fiiDiiFeed";
import { hubText } from "./homeHubLang";
import { moodBadge, breadthBadge, flowBadge, vixBadge } from "./homeHubModel";
import { TNUM } from "./HomeUi";

// BreakoutPro - home/HomeIntelHeader.jsx
// Hero of the Market Intelligence Home: one spacious search box ("Search any
// NSE stock for 360 degree Price Action, Rejection Zones & News") over the
// full NSE instrument list, and 4 instant market mood badges:
//   Market Mood  - deterministic mood score (MarketMoodEngine), tap = Market Mood
//   NSE Breadth  - advancing vs declining NIFTY 50 stocks (/api/scanner-data)
//   FII/DII Flow - NSE daily cash report, net Rs crore, tap = FII / DII screen
//   India VIX    - level and band (Low under 13, Normal to 18, High above)
// Picking a stock opens its 360 view. Missing data -> "Data unavailable".
// props: mm (shared market feed), scan (useScannerData), onStock(sym),
//        setTab, compact (mobile)
// Rules: no backtick, no triple-equals, ASCII only.

function toneCol(c, tone){
  if(tone == "up") return c.up;
  if(tone == "down") return c.down;
  if(tone == "flat") return "#EAB308";
  return c.text3;
}

function Badge(p){
  var c = useTheme().c;
  var col = toneCol(c, p.tone);
  return (
    <button type="button" onClick={p.onClick} title={p.title}
      style={{display:"flex",flexDirection:"column",alignItems:"flex-start",gap:2,minWidth:0,padding:p.compact ? "7px 9px" : "9px 12px",background:c.card,border:"1px solid "+c.border,borderLeft:"3px solid "+col,borderRadius:8,cursor:p.onClick ? "pointer" : "default",fontFamily:"inherit",textAlign:"left",color:c.text1,boxSizing:"border-box",width:"100%",...TNUM}}>
      <span style={{fontSize:10,fontWeight:700,color:c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%"}}>{p.label}</span>
      <span style={{fontSize:p.compact ? 13 : 14,fontWeight:800,color:p.tone == "na" ? c.text3 : col,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%"}}>{p.value}</span>
      <span style={{fontSize:10,color:c.text2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%"}}>{p.sub}</span>
    </button>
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
    list = <div style={{position:"absolute",left:0,right:0,top:"100%",marginTop:4,background:c.card,border:"1px solid "+c.border,borderRadius:10,overflow:"hidden",zIndex:30,boxShadow:"0 8px 24px rgba(0,0,0,0.18)"}}>{inner}</div>;
  }

  return (
    <div data-testid="home-intel-header" style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:compact ? "12px 12px" : "18px 20px",boxSizing:"border-box",width:"100%",minWidth:0}}>
      <div style={{fontSize:compact ? 14 : 17,fontWeight:800,color:c.text1,lineHeight:1.35,marginBottom:10}}>{tx.searchTitle}</div>
      <div style={{position:"relative",maxWidth:compact ? "none" : 720}}>
        <div style={{display:"flex",alignItems:"center",gap:8,background:c.bg,border:"1px solid "+(focus ? c.blue : c.border),borderRadius:10,padding:"0 12px",height:compact ? 42 : 46}}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c.text2} strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input value={q} onChange={function(e){ setQ(e.target.value); }} onFocus={function(){ setFocus(true); }} onBlur={function(){ setFocus(false); }}
            onKeyDown={function(e){ if(e.key == "Enter" && hits.length){ e.preventDefault(); pick(hits[0].sym); } if(e.key == "Escape"){ setQ(""); } }}
            placeholder={tx.searchPh} aria-label={tx.searchTitle}
            style={{flex:1,minWidth:0,background:"none",border:"none",outline:"none",fontSize:14,color:c.text1,fontFamily:"inherit"}}/>
        </div>
        {list}
      </div>
      <div style={{display:"grid",gridTemplateColumns:compact ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))",gap:compact ? 8 : 10,marginTop:compact ? 10 : 14}}>
        {badges.map(function(b){ return <Badge key={b.key} label={b.label} value={b.value} sub={b.sub} tone={b.tone} onClick={b.onClick} compact={compact}/>; })}
      </div>
    </div>
  );
}
