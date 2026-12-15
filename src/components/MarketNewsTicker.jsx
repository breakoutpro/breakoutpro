import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useMarketNews } from "../state/liveFeeds";
import MarketNewsReader, { newsAgo, shortSource } from "./MarketNewsReader";

// BreakoutPro - components/MarketNewsTicker.jsx
// Fast-scrolling "MARKET BREAKING" headline strip that sits right under the
// top index bar on Home (mobile and laptop/desktop).
// Source: /api/news?scope=india through the shared useMarketNews() store -
// Economic Times / Livemint market RSS, kept server-side to Indian share-
// market headlines only (NSE / BSE stocks, results, FII / DII, IPOs, SEBI).
// Each headline shows its publisher and age. Tapping any headline (or the
// BREAKING label) opens the Market News Reader drawer with that story first.
// The strip never hides itself. Pauses on hover / touch. With no headlines it
// says so plainly. Reduced-motion users get a static, swipeable row.
// Shown on Home only.
// Rules: no backtick, no triple-equals, ASCII only.

export default function MarketNewsTicker(props){
  var c = useTheme().c;
  var news = useMarketNews();
  var [paused, setPaused] = useState(false);
  var [now, setNow] = useState(Date.now());
  var [reduced] = useState(function(){
    try{ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }catch(e){ return false; }
  });
  var [reader, setReader] = useState({ open:false, index:0 });
  // Older builds saved a "hidden" flag; clear it so the strip always shows.
  useEffect(function(){ try{ sessionStorage.removeItem("bp_news_hidden"); }catch(e){} }, []);
  useEffect(function(){
    var id = setInterval(function(){ setNow(Date.now()); }, 60000);
    return function(){ clearInterval(id); };
  }, []);

  var items = news.items.slice(0, 18);
  // Speed scales with length so every headline moves at the same fast pace (~70px/s).
  var chars = items.reduce(function(s, n){ return s + (n.title || "").length + 24; }, 0);
  var secs = Math.max(30, Math.round(chars * 7 / 70));
  var radius = props.radius == null ? 6 : props.radius;

  function openReader(i){ setPaused(true); setReader({ open:true, index:i || 0 }); }
  function closeReader(){ setReader({ open:false, index:0 }); setPaused(false); }

  function row(copy){
    return items.map(function(n, i){
      return (
        <button type="button" key={copy + "-" + i} onClick={function(){ openReader(i); }} tabIndex={copy ? -1 : 0} aria-hidden={copy ? "true" : undefined} title="Open in Market News Reader"
          style={{display:"inline-flex",alignItems:"center",gap:6,height:"100%",padding:"0 16px",background:"none",border:"none",borderRight:"1px solid "+c.border,color:c.text1,whiteSpace:"nowrap",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
          <span style={{width:5,height:5,borderRadius:"50%",background:c.down,flexShrink:0}}></span>
          <span>{n.title}</span>
          <span style={{fontSize:10,fontWeight:700,color:c.text3}}>{shortSource(n.source)}{n.pubDate ? " \u00b7 " + newsAgo(n.pubDate, now) : ""}</span>
        </button>
      );
    });
  }

  return (
    <div data-testid="market-news-ticker" role="region" aria-label="Market breaking news"
      style={{display:"flex",alignItems:"stretch",height:32,background:c.card,border:"1px solid "+c.border,borderRadius:radius,overflow:"hidden",marginBottom:props.mb == null ? 8 : props.mb,boxSizing:"border-box",width:"100%",minWidth:0}}>
      <style>{"@keyframes bpNewsRun{from{transform:translateX(0)}to{transform:translateX(-50%)}}"}</style>
      <button type="button" onClick={function(){ openReader(0); }} aria-label="Open Market News Reader" style={{display:"flex",alignItems:"center",gap:5,padding:"0 10px",background:c.down,color:"#FFFFFF",fontSize:10,fontWeight:900,letterSpacing:0.6,whiteSpace:"nowrap",flexShrink:0,border:"none",cursor:"pointer",fontFamily:"inherit"}}>
        <span style={{width:6,height:6,borderRadius:"50%",background:"#FFFFFF",animation:"bp-pulse 1.2s infinite"}}></span>
        {props.compact ? "BREAKING" : "MARKET BREAKING"}
      </button>
      <div onMouseEnter={function(){ setPaused(true); }} onMouseLeave={function(){ setPaused(false); }}
        onTouchStart={function(){ setPaused(true); }} onTouchEnd={function(){ setPaused(false); }}
        style={{flex:1,minWidth:0,overflowX:reduced ? "auto" : "hidden",display:"flex",alignItems:"center"}}>
        {items.length ? (
          <div style={{display:"flex",alignItems:"center",width:"max-content",animation:reduced ? "none" : "bpNewsRun " + secs + "s linear infinite",animationPlayState:paused ? "paused" : "running"}}>
            {row(0)}
            {reduced ? null : row(1)}
          </div>
        ) : (
          <span style={{padding:"0 12px",fontSize:11,color:c.text2,whiteSpace:"nowrap"}}>{news.state == "loading" ? "Loading market headlines..." : "Market news unavailable right now."}</span>
        )}
      </div>
      <MarketNewsReader open={reader.open} startIndex={reader.index} onClose={closeReader}/>
    </div>
  );
}
