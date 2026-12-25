import { memo, useMemo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useMarketNews } from "../../state/liveFeeds";
import { parseItems } from "../../hooks/newsParse";
import { useQuotes } from "../../market/useQuotes";
import { FlatHead } from "../../components/flat/QuoteRow";
import { StockBadge, SourceLogo, newsSymbols } from "../../components/news/NewsCards";
import { fullSource } from "../../components/news/newsSource.js";
import { latestNews, HOME_NEWS_MAX } from "./homeNewsModel.js";

// BreakoutPro - home/HomeLatestNews.jsx
// Dec 25 (his ask): "Latest News" on Home, 5 headlines only, newest first:
//   [publisher logo]  Big bold headline
//                     24m ago - The Economic Times   (the publisher's full name, never cut)
//                     [RELIANCE -0.36%]              (the stock the headline is about, live %)
// A tap on a headline opens the News page (all news, by category); "View all news" does the same.
// The stock chip opens Range Intelligence. No news -> the section is not drawn. Nothing invented.
// props: setTab, onStock, wide
// Rules: no backtick, no triple-equals, ASCII only.

function HomeLatestNews(props){
  var c = useTheme().c;
  var feed = useMarketNews();
  var items = useMemo(function(){ return latestNews(parseItems({ ok:true, items:feed.items || [] })); }, [feed.items]);
  var quotes = useQuotes(newsSymbols(items, HOME_NEWS_MAX)).quotes;
  if(!items.length) return null;
  var wide = props.wide;
  var go = function(){ if(props.setTab) props.setTab("news"); };
  return (
    <section data-testid="home-news" aria-label="Latest News" style={{boxSizing:"border-box",width:"100%",minWidth:0,padding:wide ? "0 20px" : 0}}>
      <FlatHead title="Latest News" pad={wide ? "16px 0 8px" : "14px 10px 8px"} links={[{ label:"View all news", onClick:go }]}/>
      <div style={{display:"grid",gridTemplateColumns:wide ? "repeat(3, minmax(0, 1fr))" : "minmax(0, 1fr)",gap:wide ? 12 : 0,padding:wide ? 0 : "0 10px"}}>
        {items.map(function(n, i){
          var src = fullSource(n.source);
          return (
            <article key={(n.link || n.title) + i} data-testid="home-news-item" role="button" tabIndex={0} onClick={go}
              onKeyDown={function(e){ if(e.key == "Enter") go(); }}
              style={wide
                ? {display:"flex",gap:12,alignItems:"flex-start",background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:"12px 14px",cursor:"pointer",minWidth:0,boxSizing:"border-box"}
                : {display:"flex",gap:12,alignItems:"flex-start",borderTop:i ? "1px solid " + c.border : "none",padding:"12px 0",cursor:"pointer",minWidth:0}}>
              <SourceLogo item={n} size={wide ? 34 : 32}/>
              <div style={{flex:1,minWidth:0}}>
                <div data-testid="home-news-title" style={{fontSize:wide ? 15.5 : 16,fontWeight:800,color:c.text1,lineHeight:1.35,overflowWrap:"anywhere"}}>{n.title}</div>
                <div data-testid="home-news-meta" style={{fontSize:12.5,color:c.text3,marginTop:5,lineHeight:1.4,overflowWrap:"anywhere"}}>{n.time ? n.time + " - " : ""}{src}</div>
                {n.sym ? <div style={{marginTop:7}}><StockBadge sym={n.sym} quote={quotes[n.sym]} onStock={props.onStock}/></div> : null}
              </div>
            </article>
          );
        })}
      </div>
      <div style={{padding:wide ? "10px 0 0" : "4px 10px 0"}}>
        <button type="button" data-testid="home-news-all" onClick={go}
          style={{width:"100%",background:c.card,border:"1px solid " + c.border,borderRadius:8,padding:"11px 12px",color:c.blue,fontSize:13.5,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>View all news &#8250;</button>
      </div>
    </section>
  );
}

export default memo(HomeLatestNews);
