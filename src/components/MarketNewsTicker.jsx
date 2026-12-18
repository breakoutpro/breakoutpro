import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useMarketNews } from "../state/liveFeeds";
import MarketNewsReader, { newsAgo, shortSource } from "./MarketNewsReader";

// BreakoutPro - components/MarketNewsTicker.jsx
// "MARKET BREAKING" line that sits right under the index ticker on Home
// (mobile and laptop/desktop).
// Dec 18 (his ask): no sideways scrolling. ONE headline shows at a time and
// fades to the next one every 10 seconds, looping through the list; when new
// headlines arrive it starts again from the newest.
// Source: /api/news?scope=india through the shared useMarketNews() store -
// Economic Times / Livemint market RSS, kept server-side to Indian share-
// market headlines only (NSE / BSE stocks, results, FII / DII, IPOs, SEBI).
// Each headline shows its publisher and age. Tapping the headline (or the
// BREAKING label) opens the Market News Reader drawer with that story first.
// Pauses on hover / touch. With no headlines it says so plainly.
// Rules: no backtick, no triple-equals, ASCII only.

export var ROTATE_MS = 10000;

// Index of the next headline, looping back to the first.
export function nextHeadline(i, count){
  if(!count) return 0;
  return (i + 1) % count;
}

export default function MarketNewsTicker(props){
  var c = useTheme().c;
  var news = useMarketNews();
  var [paused, setPaused] = useState(false);
  var [now, setNow] = useState(Date.now());
  var [idx, setIdx] = useState(0);
  var [shown, setShown] = useState(true);
  var [reader, setReader] = useState({ open:false, index:0 });
  // Older builds saved a "hidden" flag; clear it so the strip always shows.
  useEffect(function(){ try{ sessionStorage.removeItem("bp_news_hidden"); }catch(e){} }, []);
  useEffect(function(){
    var id = setInterval(function(){ setNow(Date.now()); }, 60000);
    return function(){ clearInterval(id); };
  }, []);

  var items = news.items.slice(0, 18);
  var count = items.length;
  var newest = count ? (items[0].title || "") : "";
  // New headlines: start again from the newest.
  useEffect(function(){ setIdx(0); setShown(true); }, [newest]);
  // One headline at a time, next one every 10 seconds (short fade between).
  useEffect(function(){
    if(paused || count < 2) return;
    var fade = null;
    var id = setTimeout(function(){
      setShown(false);
      fade = setTimeout(function(){ setIdx(function(i){ return nextHeadline(i, count); }); setShown(true); }, 250);
    }, ROTATE_MS);
    return function(){ clearTimeout(id); if(fade) clearTimeout(fade); };
  }, [idx, paused, count]);

  var radius = props.radius == null ? 6 : props.radius;
  var cur = count ? items[Math.min(idx, count - 1)] : null;

  function openReader(i){ setPaused(true); setReader({ open:true, index:i || 0 }); }
  function closeReader(){ setReader({ open:false, index:0 }); setPaused(false); }

  return (
    <div data-testid="market-news-ticker" role="region" aria-label="Market breaking news"
      style={{display:"flex",alignItems:"stretch",height:32,background:c.card,border:"1px solid "+c.border,borderRadius:radius,overflow:"hidden",marginBottom:props.mb == null ? 8 : props.mb,boxSizing:"border-box",width:"100%",minWidth:0}}>
      <button type="button" onClick={function(){ openReader(cur ? Math.min(idx, count - 1) : 0); }} aria-label="Open Market News Reader" style={{display:"flex",alignItems:"center",gap:5,padding:"0 10px",background:c.down,color:"#FFFFFF",fontSize:10,fontWeight:900,letterSpacing:0.6,whiteSpace:"nowrap",flexShrink:0,border:"none",cursor:"pointer",fontFamily:"inherit"}}>
        <span style={{width:6,height:6,borderRadius:"50%",background:"#FFFFFF",animation:"bp-pulse 1.2s infinite"}}></span>
        {props.compact ? "BREAKING" : "MARKET BREAKING"}
      </button>
      <div onMouseEnter={function(){ setPaused(true); }} onMouseLeave={function(){ setPaused(false); }}
        onTouchStart={function(){ setPaused(true); }} onTouchEnd={function(){ setPaused(false); }}
        style={{flex:1,minWidth:0,display:"flex",alignItems:"center",overflow:"hidden"}}>
        {cur ? (
          <button type="button" data-testid="news-headline" aria-live="polite" onClick={function(){ openReader(Math.min(idx, count - 1)); }} title={cur.title}
            style={{display:"flex",alignItems:"center",gap:8,width:"100%",minWidth:0,height:"100%",padding:"0 12px",background:"none",border:"none",color:c.text1,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit",textAlign:"left",
              opacity:shown ? 1 : 0,transition:"opacity 0.25s ease"}}>
            <span style={{width:5,height:5,borderRadius:"50%",background:c.down,flexShrink:0}}></span>
            <span style={{flex:1,minWidth:0,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{cur.title}</span>
            <span style={{flexShrink:0,fontSize:10,fontWeight:700,color:c.text3,whiteSpace:"nowrap"}}>{shortSource(cur.source)}{cur.pubDate ? " \u00b7 " + newsAgo(cur.pubDate, now) : ""}</span>
          </button>
        ) : (
          <span style={{padding:"0 12px",fontSize:11,color:c.text2,whiteSpace:"nowrap"}}>{news.state == "loading" ? "Loading market headlines..." : "Market news unavailable right now."}</span>
        )}
      </div>
      <MarketNewsReader open={reader.open} startIndex={reader.index} onClose={closeReader}/>
    </div>
  );
}
