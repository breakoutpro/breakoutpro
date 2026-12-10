import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { getMarketStatus } from "../utils/marketStatus";


export default function TopBar(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks
  // above so this bar actually switches with the selected theme.
  var BG = theme.c.bg, BD = theme.c.border, BLUE=theme.c.blue, T1 = theme.c.text1, T3 = theme.c.text3;
  var isDark = theme.c.text1=="#FFFFFF";
  var onMenu=props.onMenu||function(){};
  var setTab=props.setTab||function(){};

  var [langOpen, setLangOpen] = useState(false);
  var [mkt, setMkt] = useState(function(){ return getMarketStatus(); });
  useEffect(function(){
    var id = setInterval(function(){ setMkt(getMarketStatus()); }, 30000);
    return function(){ clearInterval(id); };
  }, []);

  var mktIsLive = mkt.status=="open" || mkt.status=="muhurat";
  var mktIsNeutral = mkt.status=="weekend" || mkt.status=="preopen" || mkt.status=="muhurat_upcoming" || mkt.status=="holiday" || mkt.status=="postclose";
  var mktColor = mktIsLive ? theme.c.up : (mktIsNeutral ? theme.c.text3 : theme.c.down);
  var mktBg = mktIsLive ? "rgba(0,143,57,0.1)" : (mktIsNeutral ? theme.c.card2 : "rgba(220,38,38,0.1)");

  return (
    <div style={{background:BG,borderBottom:"1px solid "+BD,padding:"10px 12px"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <button onClick={onMenu} style={{background:"none",border:"none",padding:4,cursor:"pointer",flexShrink:0}}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2.2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6"/>
              <line x1="3" y1="12" x2="21" y2="12"/>
              <line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
          <div style={{fontSize:22,fontWeight:900,letterSpacing:-0.5}}>
            <span style={{color:T1}}>Breakout</span><span style={{color:BLUE}}>Pro</span>
          </div>
          <div title={mkt.countdown} style={{display:"flex",alignItems:"center",gap:5,background:mktBg,borderRadius:20,padding:"4px 10px",flexShrink:0}}>
            <div style={{width:6,height:6,borderRadius:"50%",background:mktColor,flexShrink:0}}/>
            <span style={{fontSize:12,fontWeight:700,color:mktColor,whiteSpace:"nowrap"}}>{mkt.label}</span>
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:10,flexShrink:0,position:"relative"}}>
          <button onClick={function(){setTab("scalper");}} aria-label="Scalper" style={{background:BLUE,border:"none",borderRadius:6,padding:"4px 9px",cursor:"pointer",fontSize:11,fontWeight:800,color:"#FFFFFF",whiteSpace:"nowrap"}}>Scalper &#9889;</button>
          <button onClick={function(){theme.setTheme(isDark?"light":"dark");}} aria-label="Toggle theme" style={{background:"none",border:"1px solid "+BD,borderRadius:6,width:26,height:26,padding:0,cursor:"pointer",color:T1,fontSize:13}}>{isDark?"\u2600":"\u263E"}</button>
          <button onClick={function(){setLangOpen(!langOpen);}} aria-label="Language" style={{background:"none",border:"1px solid "+BD,borderRadius:6,height:26,padding:"0 6px",cursor:"pointer",color:T1,fontSize:11,fontWeight:800}}>EN &#9662;</button>
          {langOpen ? (
            <div style={{position:"absolute",top:"130%",right:0,zIndex:50,background:theme.c.card,border:"1px solid "+BD,borderRadius:8,padding:4,minWidth:140}}>
              {[["EN","English"],["TE","Telugu"],["HI","Hindi"],["TA","Tamil"],["KN","Kannada"]].map(function(l){
                var on = l[0]=="EN";
                return <div key={l[0]} onClick={function(){setLangOpen(false);}} style={{display:"flex",justifyContent:"space-between",padding:"6px 8px",fontSize:12,color:on?T1:T3,fontWeight:on?800:500,cursor:"pointer"}}><span>{l[0]} &middot; {l[1]}</span><span style={{fontSize:9}}>{on?"Active":"Soon"}</span></div>;
              })}
            </div>
          ) : null}
          <button onClick={function(){setTab("alerts");}} style={{background:"none",border:"none",padding:4,cursor:"pointer",position:"relative"}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <div style={{position:"absolute",top:1,right:1,width:5,height:5,borderRadius:"50%",background:BLUE,border:"1px solid "+BG}}/>
          </button>
          <button onClick={function(){setTab("profile");}} style={{background:"none",border:"none",padding:4,cursor:"pointer"}}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
