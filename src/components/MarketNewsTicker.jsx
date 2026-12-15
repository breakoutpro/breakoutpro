import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useMarketNews } from "../state/liveFeeds";

// BreakoutPro - components/MarketNewsTicker.jsx
// Fast-scrolling "MARKET BREAKING" headline strip that sits right under the
// top index bar on Home (mobile and laptop/desktop).
// Source: /api/news?scope=india through the shared useMarketNews() store -
// Economic Times / Livemint market RSS, kept server-side to Indian share-
// market headlines only (NSE / BSE stocks, results, FII / DII, IPOs, SEBI).
// Each headline shows its publisher and age; tapping opens the article in a
// new tab. Pauses on hover / touch. With no headlines it says so plainly.
// Reduced-motion users get a static, swipeable row.
// Shown on Home only. The x button hides it until the app is opened again (this session).
// Rules: no backtick, no triple-equals, ASCII only.

function ago(iso, now){
  var t = Date.parse(iso || "");
  if(!isFinite(t)) return "";
  var m = Math.max(0, Math.round((now - t) / 60000));
  if(m < 60) return m + "m ago";
  var h = Math.round(m / 60);
  if(h < 24) return h + "h ago";
  return Math.round(h / 24) + "d ago";
}

function shortSource(s){
  if(!s) return "";
  return s.replace(" Markets", "").replace("Economic Times", "ET");
}

export default function MarketNewsTicker(props){
  var c = useTheme().c;
  var news = useMarketNews();
  var [paused, setPaused] = useState(false);
  var [now, setNow] = useState(Date.now());
  var [reduced] = useState(function(){
    try{ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }catch(e){ return false; }
  });
  var [hidden, setHidden] = useState(function(){
    try{ return sessionStorage.getItem("bp_news_hidden") == "1"; }catch(e){ return false; }
  });
  useEffect(function(){
    var id = setInterval(function(){ setNow(Date.now()); }, 60000);
    return function(){ clearInterval(id); };
  }, []);

  var items = news.items.slice(0, 18);
  // Speed scales with length so every headline moves at the same fast pace (~70px/s).
  var chars = items.reduce(function(s, n){ return s + (n.title || "").length + 24; }, 0);
  var secs = Math.max(30, Math.round(chars * 7 / 70));
  var radius = props.radius == null ? 6 : props.radius;

  function hide(){
    try{ sessionStorage.setItem("bp_news_hidden", "1"); }catch(e){}
    setHidden(true);
  }

  function row(copy){
    return items.map(function(n, i){
      return (
        <a key={copy + "-" + i} href={n.link} target="_blank" rel="noopener noreferrer" tabIndex={copy ? -1 : 0} aria-hidden={copy ? "true" : undefined}
          style={{display:"inline-flex",alignItems:"center",gap:6,padding:"0 16px",color:c.text1,textDecoration:"none",whiteSpace:"nowrap",fontSize:12,fontWeight:600,borderRight:"1px solid "+c.border}}>
          <span style={{width:5,height:5,borderRadius:"50%",background:c.down,flexShrink:0}}></span>
          <span>{n.title}</span>
          <span style={{fontSize:10,fontWeight:700,color:c.text3}}>{shortSource(n.source)}{n.pubDate ? " \u00b7 " + ago(n.pubDate, now) : ""}</span>
        </a>
      );
    });
  }

  if(hidden) return null;

  return (
    <div data-testid="market-news-ticker" role="region" aria-label="Market breaking news"
      style={{display:"flex",alignItems:"stretch",height:32,background:c.card,border:"1px solid "+c.border,borderRadius:radius,overflow:"hidden",marginBottom:props.mb == null ? 8 : props.mb,boxSizing:"border-box",width:"100%",minWidth:0}}>
      <style>{"@keyframes bpNewsRun{from{transform:translateX(0)}to{transform:translateX(-50%)}}"}</style>
      <div style={{display:"flex",alignItems:"center",gap:5,padding:"0 10px",background:c.down,color:"#FFFFFF",fontSize:10,fontWeight:900,letterSpacing:0.6,whiteSpace:"nowrap",flexShrink:0}}>
        <span style={{width:6,height:6,borderRadius:"50%",background:"#FFFFFF",animation:"bp-pulse 1.2s infinite"}}></span>
        {props.compact ? "BREAKING" : "MARKET BREAKING"}
      </div>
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
      <button onClick={hide} aria-label="Hide breaking news" title="Hide breaking news"
        style={{flexShrink:0,width:32,background:"none",border:"none",borderLeft:"1px solid "+c.border,color:c.text2,fontSize:14,cursor:"pointer",padding:0}}>&#215;</button>
    </div>
  );
}
