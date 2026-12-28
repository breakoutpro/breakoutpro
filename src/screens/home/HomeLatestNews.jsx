import { photoSrc } from "../../utils/newsPhoto.js";
import { memo, useMemo, useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useMarketNews } from "../../state/liveFeeds";
import { parseItems } from "../../hooks/newsParse";
import { useQuotes } from "../../market/useQuotes";
import { FlatHead } from "../../components/flat/QuoteRow";
import { StockBadge, SourceLogo, newsSymbols, openStory } from "../../components/news/NewsCards";
import { BrandMark } from "../../components/BrandLogo";
import { fullSource } from "../../components/news/newsSource.js";
import { latestNews, HOME_NEWS_MAX } from "./homeNewsModel.js";

// BreakoutPro - home/HomeLatestNews.jsx
// Dec 25 (his ask): "Latest News" on Home, 5 Indian market headlines only, newest first:
//   Big bold headline                                   [photo]
//   [logo] 24m ago - The Economic Times                 (photo, else stock logo, else first letter)
//   [RAILTEL -1.20%]                                    (the stock the headline is about, live %)
// A tap on a headline opens the News page (all news, by category); "View all news" does the same.
// The stock chip opens Range Intelligence. No news -> the section is not drawn. Nothing invented.
// props: setTab, onStock, wide
// Rules: no backtick, no triple-equals, ASCII only.

// Dec 25 (his ask): a small picture on the right of every headline: the story's own photo.
// Dec 28 (his ask): with no photo, the Breakout Pro logo (no stock / publisher letters).
export function NewsThumb(props){
  var c = useTheme().c;
  var n = props.n || {};
  var size = props.size || 72;
  var [bad, setBad] = useState(false);
  // Dec 25: the publisher photo loads through our own server (utils/newsPhoto.js).
  var photo = photoSrc(n.image);
  var box = { width:size, height:size, borderRadius:8, flexShrink:0, overflow:"hidden", position:"relative", boxSizing:"border-box", border:"1px solid " + c.border, background:c.card2 || c.card };
  // Dec 28 (his ask): no photo, or one that fails or is still loading -> the Breakout Pro logo
  // underneath, never an empty box. The photo loads lazily (only when it scrolls into view) and is
  // decoded off the main thread, so the page does not slow down.
  return (
    <div data-testid="home-news-thumb" aria-hidden="true" style={Object.assign({ display:"flex", alignItems:"center", justifyContent:"center" }, box, { background:c.scheme == "dark" ? "#0E131C" : "#EEF2F8" })}>
      <BrandMark size={Math.max(16, Math.round(size * 0.42))}/>
      {photo && !bad ? <img src={photo} alt="" width={size} height={size} loading="lazy" decoding="async" fetchpriority="low" referrerPolicy="no-referrer" onError={function(){ setBad(true); }}
        style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover"}}/> : null}
    </div>
  );
}

function HomeLatestNews(props){
  var c = useTheme().c;
  var feed = useMarketNews();
  var items = useMemo(function(){ return latestNews(parseItems({ ok:true, items:feed.items || [] })); }, [feed.items]);
  var quotes = useQuotes(newsSymbols(items, HOME_NEWS_MAX)).quotes;
  if(!items.length) return null;
  var wide = props.wide;
  var go = function(){ if(props.setTab) props.setTab("news"); };
  // Dec 25 (his ask, PC only): small rows - photo, headline and time on one row; a tap opens that
  // story itself (the publisher's page). The phone keeps its cards and its tap to the News page.
  if(wide) return (
    <section data-testid="home-news" aria-label="Latest News" style={{boxSizing:"border-box",width:"100%",minWidth:0,padding:"0 20px"}}>
      <FlatHead title="Latest News" size={16} pad="12px 0 6px" links={[{ label:"View all news", onClick:go }]}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2, minmax(0, 1fr))",columnGap:20,borderTop:"1px solid " + c.border}}>
        {items.map(function(n, i){
          var open = n.link ? function(){ openStory(n.link); } : go;
          return (
            <article key={(n.link || n.title) + i} data-testid="home-news-item" role="button" tabIndex={0} onClick={open}
              onKeyDown={function(e){ if(e.key == "Enter") open(); }}
              style={{display:"flex",gap:10,alignItems:"center",borderBottom:"1px solid " + c.border,padding:"7px 0",cursor:"pointer",minWidth:0}}>
              <NewsThumb n={n} size={44}/>
              <div style={{flex:1,minWidth:0}}>
                <div data-testid="home-news-title" style={{fontSize:13.5,fontWeight:800,color:c.text1,lineHeight:1.3,overflowWrap:"anywhere"}}>{n.title}</div>
                <div data-testid="home-news-meta" style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",fontSize:11.5,color:c.text3,marginTop:3}}>
                  <span>{n.time ? n.time + " - " : ""}{fullSource(n.source)}</span>
                  {n.sym ? <StockBadge sym={n.sym} quote={quotes[n.sym]} onStock={props.onStock}/> : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
  return (
    <section data-testid="home-news" aria-label="Latest News" style={{boxSizing:"border-box",width:"100%",minWidth:0,padding:wide ? "0 20px" : 0}}>
      <FlatHead title="Latest News" size={16} pad={wide ? "16px 0 8px" : "14px 10px 8px"} links={[{ label:"View all news", onClick:go }]}/>
      <div style={{display:"grid",gridTemplateColumns:wide ? "repeat(3, minmax(0, 1fr))" : "minmax(0, 1fr)",gap:wide ? 12 : 0,padding:wide ? 0 : "0 10px"}}>
        {items.map(function(n, i){
          var src = fullSource(n.source);
          return (
            <article key={(n.link || n.title) + i} data-testid="home-news-item" role="button" tabIndex={0} onClick={go}
              onKeyDown={function(e){ if(e.key == "Enter") go(); }}
              style={wide
                ? {display:"flex",gap:12,alignItems:"flex-start",background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:"12px 14px",cursor:"pointer",minWidth:0,boxSizing:"border-box"}
                : {display:"flex",gap:12,alignItems:"flex-start",borderTop:i ? "1px solid " + c.border : "none",padding:"12px 0",cursor:"pointer",minWidth:0}}>
              <div style={{flex:1,minWidth:0}}>
                <div data-testid="home-news-title" style={{fontSize:wide ? 15.5 : 16,fontWeight:800,color:c.text1,lineHeight:1.35,overflowWrap:"anywhere"}}>{n.title}</div>
                <div data-testid="home-news-meta" style={{display:"flex",alignItems:"center",gap:6,fontSize:12.5,color:c.text3,marginTop:5,lineHeight:1.4,overflowWrap:"anywhere"}}><SourceLogo item={n} size={16}/><span>{n.time ? n.time + " - " : ""}{src}</span></div>
                {n.sym ? <div style={{marginTop:7}}><StockBadge sym={n.sym} quote={quotes[n.sym]} onStock={props.onStock}/></div> : null}
              </div>
              <NewsThumb n={n} size={wide ? 76 : 72}/>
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
