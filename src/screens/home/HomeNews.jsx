import { useTheme } from "../../theme/ThemeProvider";
import { useQuotes } from "../../market/useQuotes";
import { TopStoryCard, NewsListCard, newsSymbols, openStory } from "../../components/news/NewsCards";
import { FlatHead } from "../../components/flat/QuoteRow";

// BreakoutPro - home/HomeNews.jsx
// Dec 24 (his ask): the news part of Home, now personal and kept low on the page:
//   Watchlist News > NIFTY / BANKNIFTY > Results Today (groups from home/homeNewsModel.js).
// The first headline is the large featured story; the rest are flat rows with the stock pill.
// No group -> this component renders nothing (no empty box, no "unavailable" line).
// props: groups, onStock, setTab, wide
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeNews(props){
  var c = useTheme().c;
  var groups = props.groups || [];
  var all = [];
  groups.forEach(function(g){ all = all.concat(g.items); });
  var quotes = useQuotes(newsSymbols(all, 12)).quotes;
  if(!all.length) return null;
  var go = props.setTab || function(){};
  var pad = props.wide ? "0" : "0 14px";
  var lead = all[0];

  function cardProps(n){
    return { n:n, time:n.time, source:n.source || "", quote:n.sym ? quotes[n.sym] : null, onStock:props.onStock, wide:props.wide,
      onTap:n.link ? function(){ openStory(n.link); } : null };
  }

  return (
    <section data-testid="home-news" aria-label="News for you" style={{padding:pad,minWidth:0}}>
      {groups.map(function(g, gi){
        return (
          <div key={g.key} data-testid={"home-news-" + g.key}>
            <FlatHead title={g.title} size={15} pad={gi == 0 ? (props.wide ? "4px 0 6px" : "14px 0 6px") : "16px 0 6px"} rule={true}/>
            {g.items.map(function(n, i){
              if(n == lead && n.image) return <div key={"lead" + i} style={{paddingTop:10}}><TopStoryCard {...cardProps(n)}/></div>;
              return <NewsListCard key={(n.link || n.title) + i} {...cardProps(n)}/>;
            })}
          </div>
        );
      })}
      <FlatHead title="" pad="10px 0 4px" links={[{ label:"More news", onClick:function(){ go("news"); } }]}/>
    </section>
  );
}
