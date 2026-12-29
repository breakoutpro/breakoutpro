import { memo, useMemo, useEffect, useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useMarketNews } from "../../state/liveFeeds";
import { parseItems } from "../../hooks/newsParse";
import { useQuotes } from "../../market/useQuotes";
import { StockBadge, newsSymbols, openStory } from "../../components/news/NewsCards";
import { fullSource } from "../../components/news/newsSource.js";
import { latestNews } from "./homeNewsModel.js";
import { NewsThumb } from "./HomeLatestNews";
import { Caption } from "./HomeRangeMoodRow";

// BreakoutPro - home/HomeNewsLine.jsx
// Dec 28 (his ask): News is one of our main features, so it is a full card, not a line at the end.
//   Laptop: column 3 of Home - "Latest News", 5 headlines, each with its time, its paper and the
//           stock it is about (live % tag), and a small photo.
//   Phone:  right after Candle Psychology - 3 headlines and "View all", each with its small photo
//           on the right like the laptop (Dec 28).
// A tap on a headline opens that full story. A headline that came in since the last visit to
// Home has a small "NEW" dot. "View all" opens the News page. No news -> not drawn.
// DATA: the same live RSS feed as before (state/liveFeeds) - read only.
// props: setTab, onStock, wide, fill (laptop: the card takes the height left in its column and
//   spreads its 5 headlines over it)
// Rules: no backtick, no triple-equals, ASCII only.

// Dec 29 (his ask): 4 on laptop so Home fits 100% zoom; headlines cut to 2 lines.
export var HOME_NEWS_PC = 4;
export var HOME_NEWS_PHONE = 3;
var SEEN_KEY = "bp_home_news_seen";
// On the first visit a story from the last hour counts as new.
var FIRST_VISIT_NEW_MS = 60 * 60000;

// Pure: is this story new for the reader? seenAt = newest story time at the last visit.
export function isNewStory(pubMs, seenAt, now){
  if(typeof pubMs != "number" || !isFinite(pubMs)) return false;
  if(typeof seenAt == "number" && isFinite(seenAt)) return pubMs > seenAt;
  return now - pubMs <= FIRST_VISIT_NEW_MS;
}

function readSeen(){ try{ var v = parseInt(localStorage.getItem(SEEN_KEY) || "", 10); return isFinite(v) ? v : null; }catch(e){ return null; } }

function HomeNewsLine(props){
  var c = useTheme().c;
  var feed = useMarketNews();
  var wide = props.wide;
  var max = wide ? HOME_NEWS_PC : HOME_NEWS_PHONE;
  var items = useMemo(function(){ return latestNews(parseItems({ ok:true, items:feed.items || [] }), max); }, [feed.items, max]);
  var quotes = useQuotes(newsSymbols(items, max)).quotes;
  // The "seen" mark from the last visit, read once when Home opens.
  var [seenAt] = useState(readSeen);
  var newest = items.reduce(function(m, n){ var t = Date.parse(n.pubDateRaw) || 0; return t > m ? t : m; }, 0);
  useEffect(function(){ if(newest){ try{ localStorage.setItem(SEEN_KEY, String(Math.max(newest, readSeen() || 0))); }catch(e){} } }, [newest]);
  if(!items.length) return null;
  var now = Date.now();
  var all = function(){ if(props.setTab) props.setTab("news"); };
  return (
    <section data-testid="home-news" aria-label="Latest News"
      style={{display:"flex",flexDirection:"column",justifyContent:props.fill ? "space-between" : "flex-start",background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:wide ? "8px 12px 4px" : "8px 11px 2px",boxSizing:"border-box",width:"100%",minWidth:0}}>
      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8}}>
        <span style={{minWidth:0}}><Caption c={c} text="Latest News"/></span>
        <button type="button" data-testid="home-news-all" onClick={all} style={{background:"none",border:"none",padding:0,color:c.blue,fontSize:12.5,fontWeight:800,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>View all &#8250;</button>
      </div>
      {items.map(function(n, i){
        var open = n.link ? function(){ openStory(n.link); } : all;
        var fresh = isNewStory(Date.parse(n.pubDateRaw), seenAt, now);
        return (
          <article key={(n.link || n.title) + i} data-testid="home-news-item" role="button" tabIndex={0} onClick={open}
            onKeyDown={function(e){ if(e.key == "Enter") open(); }}
            style={{display:"flex",gap:10,alignItems:"flex-start",borderTop:i ? "1px solid " + c.border : "none",marginTop:i ? 0 : 4,padding:"7px 0",cursor:"pointer",minWidth:0}}>
            <div style={{flex:1,minWidth:0}}>
              <div data-testid="home-news-title" style={Object.assign({fontSize:wide ? 13 : 14,fontWeight:800,color:c.text1,lineHeight:1.3,overflowWrap:"anywhere"}, wide ? {display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"} : null)}>
                {fresh ? <span data-testid="home-news-new" title="New since your last visit" style={{display:"inline-flex",alignItems:"center",gap:3,marginRight:6,fontSize:10,fontWeight:900,color:c.blue,verticalAlign:"1px"}}><span style={{width:6,height:6,borderRadius:3,background:c.blue,display:"inline-block"}}/>NEW</span> : null}
                {n.title}
              </div>
              <div data-testid="home-news-meta" style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",fontSize:11.5,color:c.text3,marginTop:3}}>
                <span>{n.time ? n.time + " - " : ""}{fullSource(n.source)}</span>
                {n.sym ? <StockBadge sym={n.sym} quote={quotes[n.sym]} onStock={props.onStock}/> : null}
              </div>
            </div>
            <NewsThumb n={n} size={wide ? (props.fill ? 52 : 44) : 56}/>
          </article>
        );
      })}
    </section>
  );
}

export default memo(HomeNewsLine);
