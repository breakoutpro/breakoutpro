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
// Dec 18 (round 5, his ask): a long headline wraps onto 2 lines (no "..."
// cut on one line), and a small ring on the right counts 10s -> 1s until the
// next headline.
// Dec 19 (his ask): the big red BREAKING block is gone. A small red
// BREAKING tag sits on the source line, and the headline itself gets the
// whole width in a bigger, bolder font (14 px phone, 15 px laptop).
// Dec 22 (his ask): the countdown timer moves up next to the news time
// (source . age line), and the headline gets the full width with the whole
// text shown - no 2-line cut.
// Rules: no backtick, no triple-equals, ASCII only.

export var ROTATE_MS = 10000;
export var ROTATE_S = ROTATE_MS / 1000;

// Countdown ring: part of the circle still to run (1 = full, 0 = empty).
export function ringPart(left){
  var v = Math.max(0, Math.min(ROTATE_S, Number(left) || 0));
  return v / ROTATE_S;
}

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
  // One headline at a time. A 1-second tick counts 10 -> 1; at 0 the line
  // fades and the next headline comes in (Dec 18). Paused: the count holds.
  var [left, setLeft] = useState(ROTATE_S);
  useEffect(function(){ setLeft(ROTATE_S); }, [idx, newest]);
  useEffect(function(){
    if(paused || count < 2) return;
    var id = setInterval(function(){ setLeft(function(v){ return v > 0 ? v - 1 : 0; }); }, 1000);
    return function(){ clearInterval(id); };
  }, [paused, count]);
  useEffect(function(){
    if(left > 0 || count < 2) return;
    setShown(false);
    var fade = setTimeout(function(){ setIdx(function(i){ return nextHeadline(i, count); }); setShown(true); }, 250);
    return function(){ clearTimeout(fade); };
  }, [left, count]);

  var radius = props.radius == null ? 6 : props.radius;
  var cur = count ? items[Math.min(idx, count - 1)] : null;

  function openReader(i){ setPaused(true); setReader({ open:true, index:i || 0 }); }
  function closeReader(){ setReader({ open:false, index:0 }); setPaused(false); }

  return (
    <div data-testid="market-news-ticker" role="region" aria-label="Market breaking news"
      style={{display:"flex",alignItems:"stretch",minHeight:props.compact ? 44 : 40,background:c.card,border:"1px solid "+c.border,borderRadius:radius,overflow:"hidden",marginBottom:props.mb == null ? 8 : props.mb,boxSizing:"border-box",width:"100%",minWidth:0}}>
      <div onMouseEnter={function(){ setPaused(true); }} onMouseLeave={function(){ setPaused(false); }}
        onTouchStart={function(){ setPaused(true); }} onTouchEnd={function(){ setPaused(false); }}
        style={{flex:1,minWidth:0,display:"flex",alignItems:"center",overflow:"hidden"}}>
        {cur ? (
          <button type="button" data-testid="news-headline" aria-live="polite" onClick={function(){ openReader(Math.min(idx, count - 1)); }} title={cur.title}
            style={{display:"flex",alignItems:"center",gap:8,width:"100%",minWidth:0,height:"100%",padding:"7px 10px 7px 12px",background:"none",border:"none",color:c.text1,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit",textAlign:"left",
              opacity:shown ? 1 : 0,transition:"opacity 0.25s ease"}}>
            <span style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:3}}>
              <span style={{display:"flex",alignItems:"center",gap:6,minWidth:0}}>
                <span data-testid="news-breaking-tag" style={{display:"inline-flex",alignItems:"center",gap:4,background:c.down,color:"#FFFFFF",fontSize:9,fontWeight:900,letterSpacing:0.6,borderRadius:3,padding:"1px 5px",lineHeight:"13px",flexShrink:0}}>
                  <span style={{width:5,height:5,borderRadius:"50%",background:"#FFFFFF",animation:"bp-pulse 1.2s infinite"}}></span>BREAKING
                </span>
                <span style={{fontSize:10,fontWeight:700,color:c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",minWidth:0}}>{shortSource(cur.source)}{cur.pubDate ? " \u00b7 " + newsAgo(cur.pubDate, now) : ""}</span>
                {count > 1 ? <CountdownRing left={left} paused={paused} c={c}/> : null}
              </span>
              <span data-testid="news-full-title" style={{fontSize:props.compact ? 14 : 15,fontWeight:700,lineHeight:1.3,overflowWrap:"anywhere",whiteSpace:"normal"}}>{cur.title}</span>
            </span>
          </button>
        ) : (
          <span style={{padding:"10px 12px",fontSize:12,color:c.text2,whiteSpace:"nowrap"}}><span style={{color:c.down,fontWeight:900,fontSize:9,letterSpacing:0.6,marginRight:6}}>BREAKING</span>{news.state == "loading" ? "Loading market headlines..." : "Market news unavailable right now."}</span>
        )}
      </div>
      <MarketNewsReader open={reader.open} startIndex={reader.index} onClose={closeReader}/>
    </div>
  );
}

// Small ring next to the news time: seconds until the next headline.
function CountdownRing(p){
  var c = p.c;
  var R = 8, L = 2 * Math.PI * R;
  var part = ringPart(p.left);
  return (
    <span data-testid="news-countdown" aria-label={"Next headline in " + p.left + " seconds"} title={p.paused ? "Paused" : "Next headline in " + p.left + "s"}
      style={{display:"inline-flex",alignItems:"center",flexShrink:0}}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r={R} fill="none" stroke={c.border} strokeWidth="2"/>
        <circle cx="10" cy="10" r={R} fill="none" stroke={c.down} strokeWidth="2" strokeLinecap="round"
          strokeDasharray={L} strokeDashoffset={L * (1 - part)} transform="rotate(-90 10 10)" style={{transition:"stroke-dashoffset 1s linear"}}/>
        <text x="10" y="13" textAnchor="middle" fontSize="8" fontWeight="800" fill={c.text1} style={{fontVariantNumeric:"tabular-nums"}}>{Math.max(1, p.left)}</text>
      </svg>
    </span>
  );
}
