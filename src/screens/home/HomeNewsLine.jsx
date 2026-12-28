import { memo, useMemo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useMarketNews } from "../../state/liveFeeds";
import { parseItems } from "../../hooks/newsParse";
import { openStory } from "../../components/news/NewsCards";
import { fullSource } from "../../components/news/newsSource.js";
import { latestNews } from "./homeNewsModel.js";

// BreakoutPro - home/HomeNewsLine.jsx
// Dec 28 (his ask): Home keeps only the 3 newest "Latest News" headlines, small.
//   Laptop: one line under the feature grid - "Latest News" then 3 headlines side by side
//           (each in full, then the time and the paper).
//   Phone:  the same 3 headlines as short rows.
// A tap on a headline opens that story; "View all" opens the News page. No news -> not drawn.
// props: setTab, wide
// Rules: no backtick, no triple-equals, ASCII only.

export var HOME_LINE_NEWS = 3;

function HomeNewsLine(props){
  var c = useTheme().c;
  var feed = useMarketNews();
  var items = useMemo(function(){ return latestNews(parseItems({ ok:true, items:feed.items || [] }), HOME_LINE_NEWS); }, [feed.items]);
  if(!items.length) return null;
  var wide = props.wide;
  var all = function(){ if(props.setTab) props.setTab("news"); };
  var head = (
    <span style={{display:"flex",flexDirection:wide ? "column" : "row",justifyContent:wide ? "center" : "space-between",alignItems:wide ? "flex-start" : "baseline",gap:2,flex:wide ? "0 0 104px" : "none",padding:wide ? 0 : "0 0 4px"}}>
      <span style={{fontSize:16,fontWeight:800,color:c.text1,whiteSpace:"nowrap"}}>Latest News</span>
      <button type="button" data-testid="home-news-all" onClick={all} style={{background:"none",border:"none",padding:0,color:c.blue,fontSize:12.5,fontWeight:800,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>View all &#8250;</button>
    </span>
  );
  return (
    <section data-testid="home-news" aria-label="Latest News"
      style={{display:wide ? "flex" : "block",gap:14,alignItems:"stretch",boxSizing:"border-box",width:"100%",minWidth:0,padding:wide ? "8px 20px 4px" : "10px 10px 4px"}}>
      {head}
      <div style={{display:"grid",gridTemplateColumns:wide ? "repeat(" + items.length + ", minmax(0, 1fr))" : "minmax(0, 1fr)",gap:wide ? 10 : 0,flex:1,minWidth:0}}>
        {items.map(function(n, i){
          var open = n.link ? function(){ openStory(n.link); } : all;
          return (
            <article key={(n.link || n.title) + i} data-testid="home-news-item" role="button" tabIndex={0} onClick={open}
              onKeyDown={function(e){ if(e.key == "Enter") open(); }}
              style={wide
                ? {background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:"6px 10px",cursor:"pointer",minWidth:0,boxSizing:"border-box"}
                : {borderTop:"1px solid " + c.border,padding:"7px 0",cursor:"pointer",minWidth:0}}>
              <div data-testid="home-news-title" style={{fontSize:13,fontWeight:800,color:c.text1,lineHeight:1.3,overflowWrap:"anywhere"}}>{n.title}</div>
              <div data-testid="home-news-meta" style={{fontSize:11.5,color:c.text3,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{n.time ? n.time + " - " : ""}{fullSource(n.source)}</div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default memo(HomeNewsLine);
