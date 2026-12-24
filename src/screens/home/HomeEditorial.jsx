import { useTheme } from "../../theme/ThemeProvider";
import { useQuotes } from "../../market/useQuotes";
import { TopStoryCard, NewsListCard, newsSymbols, openStory } from "../../components/news/NewsCards";
import { FlatHead } from "../../components/flat/QuoteRow";

// BreakoutPro - home/HomeEditorial.jsx
// Dec 24 (his ask, Bloomberg India look): the editorial news part of Home.
//   1 one full-width featured story: large photo, time, bold high-contrast headline and the
//     related NSE stock pill (RELIANCE +1.45%, live % from the shared quote store)
//   2 clean horizontal news rows: headline + time + stock pill on the left, square photo right
// No card boxes, no badge stacks: thin divider lines only. A tap opens the publisher's story;
// the stock pill opens Range Intelligence. Photos are the publisher's own (RSS); a missing photo
// shows a clean fallback, never a broken image. No news -> one honest line.
// props: news (live RSS items), onStock, setTab, wide, rows (default 5)
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeEditorial(props){
  var c = useTheme().c;
  var items = (props.news || []).filter(function(n){ return n && n.title; });
  var lead = items.filter(function(n){ return n.image; })[0] || items[0] || null;
  var rest = items.filter(function(n){ return n != lead; }).slice(0, props.rows || 5);
  var quotes = useQuotes(newsSymbols([lead].concat(rest).filter(function(x){ return x; }), 12)).quotes;
  var go = props.setTab || function(){};
  var pad = props.wide ? "0" : "0 14px";

  function cardProps(n){
    return { n:n, time:n.time, source:n.source || "", quote:n.sym ? quotes[n.sym] : null, onStock:props.onStock, wide:props.wide,
      onTap:n.link ? function(){ openStory(n.link); } : null };
  }

  if(!lead){
    return (
      <section data-testid="home-editorial" style={{padding:pad}}>
        <div style={{padding:"28px 0",textAlign:"center",fontSize:13,color:c.text2,borderBottom:"1px solid " + c.border}}>Market news is unavailable right now.</div>
      </section>
    );
  }
  return (
    <section data-testid="home-editorial" aria-label="Top news" style={{padding:pad,minWidth:0}}>
      <div style={{paddingTop:props.wide ? 4 : 14}}>
        <TopStoryCard {...cardProps(lead)}/>
      </div>
      {rest.map(function(n, i){ return <NewsListCard key={(n.link || n.title) + i} {...cardProps(n)}/>; })}
      <FlatHead title="" pad="10px 0 4px" links={[{ label:"More news", onClick:function(){ go("news"); } }]}/>
    </section>
  );
}
