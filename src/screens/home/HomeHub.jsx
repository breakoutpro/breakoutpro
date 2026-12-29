import { useRef, useCallback, useMemo } from "react";
import { useScannerData } from "./hooks/useScannerData";
import HomeLanding from "./HomeLanding";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useFiiDii } from "../../state/fiiDiiFeed";
import { niftyRange, homeMood, rangeMoodText } from "./homeRangeMoodModel";
import { indexCandles } from "./homeCandleModel";
import { useNow } from "./hooks/useHomeFeeds.js";
import { closeSessionDay, dayLabel } from "../../market/priceStamp.js";
import { marketOpen } from "../../components/TopSecurities";
import { MoodCard, RangeCard, BreakoutsCard, CandleCard } from "./HomeFeatureCards";
import { HomeResultsOnly } from "./HomeTopRows";
import HomeNewsLine from "./HomeNewsLine";
import { useFastIndexQuotes, withFastPrices } from "../../hooks/useFastIndexQuotes";
import HomeWhyMoving from "./HomeWhyMoving";
import HomeBottomFeatures from "./HomeBottomFeatures";
import HomeGainLose from "./HomeGainLose";
import ProChart from "../../components/ProChart";
import { useLiveScan } from "../../market/useLiveScan";
import { todayBreakouts, breakoutScanInfo, lastSessionBreakouts } from "../../market/liveScan.js";

// BreakoutPro - home/HomeHub.jsx
// The body of Home, shared by Mobile, Tablet, Laptop and Desktop.
//   Before login: HomeLanding (about the app), with no market data.
//   After login (Dec 28, his ask: Home is about our own analysis + education features, not index
//   prices; the slim index strip with expiry badges above is drawn by the layout file, HomeIndexStrip):
//     Laptop / desktop: one screen, no scroll at 1366 x 768 (100% zoom), 3 columns -
//       1 Market Mood + Candle Psychology, 2 Range Intelligence + Breakouts (top 5),
//       3 Latest News (5 headlines).
//     Phone / tablet: one small card per feature - Market Mood, Range Intelligence, Breakouts
//       (top 3), Candle Psychology, Latest News (3) - then Why is it moving?, Results Today and
//       Options / Alerts / Big Deals as before.
//   In each card the number that matters is big. A card with no real data is not drawn.
// Data, colours and names are the ones Home already used; only the layout changed.
// Breakout Pro is analysis and education, not a brokerage: no order buttons, no buy / sell / target
// wording. English only. Volume is "4.7x normal".
// props: variant, mm, setTab, onStock, onScalp, onOptions, user, isPrem, isAdmin, onLogin
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeHub(props){
  var v = props.variant || "desktop";
  var mobile = v == "mobile";
  if(!props.user) return <HomeLanding variant={v} onLogin={props.onLogin}/>;
  return <Workspace {...props} variant={v} mobile={mobile}/>;
}

function Workspace(props){
  var mobile = props.mobile;
  var wide = !mobile && props.variant != "tablet";
  var c = useTheme().c;
  var tx = rangeMoodText(useLang());
  var fd = useFiiDii();
  var now = useNow(30000);
  // The scanner tags are re-worked from the ONE live quote (market/liveScan.js), so Breakouts never
  // reads the day before.
  var scan = useLiveScan(useScannerData());
  var brk = useMemo(function(){ return todayBreakouts(scan, 50); }, [scan]);
  var brkInfo = useMemo(function(){ return breakoutScanInfo(scan); }, [scan]);
  // With no live quote to re-check, the last session's scanner tags (dated).
  var brkAll = useMemo(function(){ return brk.length ? brk : lastSessionBreakouts(scan, 50); }, [brk, scan]);
  // Stable callbacks, so the memoized sections do not re-render on every index tick.
  var pr = useRef(props);
  pr.current = props;
  var openStock = useCallback(function(s){
    var p = pr.current;
    var sym = s && s.sym ? s.sym : s;
    if(p.onStock){ p.onStock({ sym:sym }); return; }
    if(p.onScalp) p.onScalp(sym);
  }, []);
  var goTab = useCallback(function(t){ if(pr.current.setTab) pr.current.setTab(t); }, []);
  var openOptions = useCallback(function(){ var p = pr.current; if(p.onOptions) p.onOptions(); else if(p.setTab) p.setTab("optionsintelpro"); }, []);

  // Dec 28 (his ask): Range and Candle follow the live index price (5 s light check, see the hook).
  var fast = useFastIndexQuotes();
  var data = withFastPrices(props.mm ? props.mm.data : null, fast);
  var range = niftyRange(data);
  var mood = homeMood(props.mm ? props.mm.mood : null, data, fd && fd.state == "live" ? fd.data : null);
  var candles = indexCandles(data);
  var candleWhen = marketOpen() ? "today" : dayLabel(closeSessionDay(now));
  var showBrk = brkAll.some(function(b){ return b.kind == "up" || b.kind == "down"; }) || !!brkInfo;
  // Taps: on PC each card opens its own page (Dec 25); the phone keeps its taps as they were.
  var go = {
    range:wide ? function(){ try{ window.dispatchEvent(new CustomEvent("bp_open_stock", { detail:{ sym:"NIFTY" } })); }catch(e){} } : function(){ goTab("markets"); },
    mood:function(){ goTab(wide ? "marketmood" : "markets"); },
    brk:function(){ goTab(wide ? "breakoutscan" : "scan"); },
    candle:function(){ goTab("candle"); }
  };
  var card = {
    mood:mood ? <MoodCard key="mood" c={c} tx={tx} m={mood} wide={wide} go={go.mood}/> : null,
    range:range ? <RangeCard key="range" c={c} tx={tx} r={range} wide={wide} go={go.range}/> : null,
    brk:showBrk ? <BreakoutsCard key="brk" c={c} items={brkAll} info={brkInfo} rows={wide ? 5 : 3} wide={wide} go={go.brk}/> : null,
    candle:candles.length ? <CandleCard key="candle" c={c} list={candles} when={candleWhen} wide={wide} go={go.candle}/> : null
  };

  // Dec 28 (his second ask). Laptop: 3 columns, the whole Home on one screen at 1366 x 768 (100%
  // zoom), each card only as tall as its content:
  //   1 Market Mood + Candle Psychology | 2 Range Intelligence + Breakouts (top 5) | 3 Latest News (5).
  // Phone: one small card per feature - Market Mood, Range Intelligence, Breakouts (top 3) first, so
  // they show without scrolling, then Candle Psychology and Latest News (3). Under them, as before:
  // Why is it moving?, Results Today and Options / Alerts / Big Deals. Expiry is a badge in the
  // index strip now (no Expiry card on Home).
  if(wide){
    // Dec 29 (his ask): under the cards the empty half of the page gets the NIFTY intraday chart (the
    // app's own ProChart, 5 min, moves live) on the left and Top Gainers / Top Losers (HomeGainLose)
    // beside it; Latest News keeps the right column. Everything fits 1366 x 768 with no scroll.
    var grow = function(el, k){ return el ? <div key={k} style={{flex:"1 1 auto",display:"flex",minHeight:0}}>{el}</div> : null; };
    var col = function(items, i){ return <div key={"col" + i} data-testid={"home-col-" + i} style={{display:"flex",flexDirection:"column",gap:10,minWidth:0}}>{items}</div>; };
    return (
      <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",flex:"1 1 auto",width:"100%",minWidth:0,minHeight:0,paddingBottom:4}}>
        <section data-testid="home-grid" aria-label="Home features"
          style={{flex:"1 1 auto",minHeight:0,display:"grid",gridTemplateColumns:"minmax(0, 2fr) minmax(0, 1.15fr)",alignItems:"stretch",gap:10,padding:"10px 20px 2px",boxSizing:"border-box",width:"100%"}}>
          <div style={{display:"flex",flexDirection:"column",gap:10,minWidth:0,minHeight:0}}>
            <div style={{display:"grid",gridTemplateColumns:"minmax(0, 1fr) minmax(0, 1fr)",gap:10,alignItems:"start"}}>
              {col([card.mood, card.candle], 1)}
              {col([card.range, card.brk], 2)}
            </div>
            <div data-testid="home-chart-row" style={{flex:"1 1 auto",minHeight:190,display:"grid",gridTemplateColumns:"minmax(0, 1.35fr) minmax(0, 1fr)",gap:10}}>
              <div data-testid="home-nifty-chart" style={{display:"flex",flexDirection:"column",minWidth:0,minHeight:0}}>
                <ProChart symbol="NIFTY" tf="5m" fill={true} compact={true}/>
              </div>
              <div data-testid="home-gainlose" style={{minWidth:0,minHeight:0,overflow:"hidden"}}>
                <HomeGainLose scan={scan} rows={7} onStock={openStock}/>
              </div>
            </div>
          </div>
          {col([grow(<HomeNewsLine key="news" setTab={goTab} onStock={openStock} wide={true} fill={true}/>, "news")], 3)}
        </section>
      </div>
    );
  }
  return (
    <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",width:"100%",minWidth:0,paddingBottom:24}}>
      <section data-testid="home-grid" aria-label="Home features" style={{display:"grid",gridTemplateColumns:"minmax(0, 1fr)",gap:8,padding:"8px 10px 0",boxSizing:"border-box",width:"100%"}}>
        {[card.mood, card.range, card.brk, card.candle]}
        <HomeNewsLine setTab={goTab} onStock={openStock} wide={false}/>
      </section>
      <HomeWhyMoving onStock={openStock} wide={false}/>
      <HomeResultsOnly onOptions={openOptions} onStock={openStock} setTab={goTab}/>
      <HomeBottomFeatures setTab={goTab} onOptions={openOptions} onStock={openStock} wide={false}/>
    </div>
  );
}
