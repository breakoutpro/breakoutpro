import { useRef, useCallback, useMemo } from "react";
import { useScannerData } from "./hooks/useScannerData";
import { useMarketNews } from "../../state/liveFeeds";
import { useWatchlist } from "../../hooks/useWatchlist";
import { parseItems } from "../../hooks/newsParse";
import { findInstrument } from "../../market/instruments";
import { homeNewsGroups, watchStocks } from "./homeNewsModel";
import { useWatchNews } from "./useWatchNews";
import HomeLanding from "./HomeLanding";
import HomeNews from "./HomeNews";
import HomeQuickLinks from "./HomeQuickLinks";
import HomeSignalRows from "./HomeSignalRows";
import HomeTodayBreakouts from "./HomeTodayBreakouts";
import { useLiveScan } from "../../market/useLiveScan";
import { todayBreakouts } from "../../market/liveScan.js";

// BreakoutPro - home/HomeHub.jsx
// The body of Home, shared by Mobile, Tablet, Laptop and Desktop.
//   Before login: HomeLanding (about the app, feature tiles, why choose),
//   with no market data (Dec 18 follow-up).
//   After login (Dec 24, his ask: Bloomberg India front page, zero box clutter):
//     1 HomeEditorial: one full-width featured story (photo, time, bold headline, NSE stock pill),
//       then flat news rows with square photos and stock pills
//     0 (Dec 24, his ask) HomeTodayBreakouts: at most 3 compact rows of today's breakouts, right
//       under the Range | Mood row; hidden when there is none
//     2 HomeSignalRows: Live Breakout Signals and Bullish Swing Picks as borderless rows
//       (a row opens Range Intelligence; the heads link to Scanner, Swing and Scalper Mode)
//   Phone / tablet: one column. Laptop / desktop: news 65% | rows 35%.
//   Dec 24 follow-up (his ask):
//     - one slim row Options | FII/DII | News on top (those left the top tab row)
//     - news is personal: Watchlist News > NIFTY / BANKNIFTY > Results Today, from the Indian
//       market feed (/api/news?scope=india) plus the watchlist stocks' own news; no global or
//       crypto stories. No headline in any group -> no news section at all.
//   The header, tab row and Top Securities strip sit above (app shell + layout files).
// Breakout Pro is analysis and education, not a brokerage: no order
// buttons, no buy / sell wording. The two row titles "Live Breakout Signals" and "Bullish Swing
// Picks" are his own names (Dec 22, Dec 24).
// props: variant, mm, news, setTab, onStock, onScalp, onOptions, user, isPrem, isAdmin, onLogin
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeHub(props){
  var v = props.variant || "desktop";
  var mobile = v == "mobile";
  if(!props.user) return <HomeLanding variant={v} onLogin={props.onLogin}/>;
  return <Workspace {...props} variant={v} mobile={mobile}/>;
}

function Workspace(props){
  var mobile = props.mobile;
  // Dec 24 (his ask): the scanner tags are re-worked from the ONE live quote (market/liveScan.js),
  // so Today's Breakouts and Live Breakout Signals never read the day before.
  var scan = useLiveScan(useScannerData());
  var brk = useMemo(function(){ return todayBreakouts(scan, 3); }, [scan]);
  var brkSyms = useMemo(function(){ return brk.map(function(b){ return b.sym; }); }, [brk]);
  // Stable callbacks, so the memoized rows do not re-render on every index tick.
  var pr = useRef(props);
  pr.current = props;
  var openRange = useCallback(function(sym){
    var p = pr.current;
    if(p.onStock){ p.onStock({ sym:sym }); return; }
    if(p.onScalp) p.onScalp(sym);
  }, []);
  var goTab = useCallback(function(t){ if(pr.current.setTab) pr.current.setTab(t); }, []);
  var scalp = props.onScalp ? function(){ props.onScalp(); } : null;
  var rows = <HomeSignalRows scan={scan} onStock={openRange} setTab={goTab} onScalp={scalp} isPrem={!!(props.isPrem || props.isAdmin)} max={5} skip={brkSyms}/>;
  // Personal news (home/homeNewsModel.js).
  var feed = useMarketNews();
  var wl = useWatchlist();
  var stocks = watchStocks(wl.list);
  var watchFeed = useWatchNews(stocks);
  var groups = useMemo(function(){
    var names = {};
    stocks.forEach(function(s){ var ins = findInstrument(s); if(ins && ins.name) names[s] = ins.name; });
    return homeNewsGroups(parseItems({ ok:true, items:feed.items }), watchFeed, wl.list, names, Date.now());
  }, [feed.items, watchFeed, stocks.join("|")]);
  var wide = !mobile && props.variant != "tablet";
  var links = <HomeQuickLinks setTab={props.setTab} wide={wide}/>;
  var breakouts = <HomeTodayBreakouts items={brk} onStock={openRange} setTab={goTab} wide={wide}/>;
  var news = groups.length ? <HomeNews groups={groups} onStock={props.onStock} setTab={props.setTab} wide={wide}/> : null;
  if(!wide){
    return <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",width:"100%",minWidth:0}}>{breakouts}{links}{news}<div style={{marginTop:6}}>{rows}</div></div>;
  }
  // Laptop / desktop: news 65% | signal rows 35%, like a Bloomberg front page (rows full width when no news).
  return (
    <div style={{width:"100%",minWidth:0}}>
      {breakouts}
      {links}
      <div data-testid="home-hub" style={{display:"grid",gridTemplateColumns:news ? "minmax(0, 65fr) minmax(320px, 35fr)" : "minmax(0, 1fr)",gap:28,padding:"14px 20px 0",width:"100%",boxSizing:"border-box",alignItems:"start"}}>
        {news}
        <div style={{minWidth:0}}>{rows}</div>
      </div>
    </div>
  );
}
