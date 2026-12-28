import { useRef, useCallback, useMemo } from "react";
import { useScannerData } from "./hooks/useScannerData";
import HomeLanding from "./HomeLanding";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useFiiDii } from "../../state/fiiDiiFeed";
import { niftyRange, homeMood, rangeMoodText } from "./homeRangeMoodModel";
import { niftyCandle } from "./homeCandleModel";
import { whyText, expiryLine } from "./homeWhyModel.js";
import { useCalendar, useNow } from "./hooks/useHomeFeeds.js";
import { gainLoseRows } from "./homeCleanModel";
import { isoDayLabel, closeSessionDay, dayLabel } from "../../market/priceStamp.js";
import { marketOpen } from "../../components/TopSecurities";
import { MoodCard, RangeCard, BreakoutsCard, CandleCard, ExpiryCard, MoversCard } from "./HomeFeatureCards";
import { HomeResultsOnly } from "./HomeTopRows";
import HomeNewsLine from "./HomeNewsLine";
import HomeWhyMoving from "./HomeWhyMoving";
import HomeBottomFeatures from "./HomeBottomFeatures";
import { useLiveScan } from "../../market/useLiveScan";
import { todayBreakouts, breakoutScanInfo, lastSessionBreakouts } from "../../market/liveScan.js";

// BreakoutPro - home/HomeHub.jsx
// The body of Home, shared by Mobile, Tablet, Laptop and Desktop.
//   Before login: HomeLanding (about the app), with no market data.
//   After login (Dec 28, his ask: Home is about our own analysis + education features, not index
//   prices; the slim index strip above is drawn by the layout file, HomeIndexStrip):
//     Laptop / desktop: one screen, no scroll at 1366 x 768 (100% zoom), 3 columns -
//       1 Market Mood + Expiry Countdown, 2 Range Intelligence + Candle Psychology,
//       3 Breakouts / Breakdowns + Top Gainers / Losers; then one line of 3 Latest News headlines.
//     Phone / tablet: one small card per feature - Market Mood, Range Intelligence, Breakouts
//       (top 3), Candle Psychology, Expiry Countdown, Top Gainers / Losers - then 3 headlines, then
//       Why is it moving?, Results Today and Options / Alerts / Big Deals as before.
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
  var wt = whyText();
  var fd = useFiiDii();
  var now = useNow(30000);
  var cal = useCalendar();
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

  var data = props.mm ? props.mm.data : null;
  var range = niftyRange(data);
  var mood = homeMood(props.mm ? props.mm.mood : null, data, fd && fd.state == "live" ? fd.data : null);
  var candle = niftyCandle(data);
  var candleLabel = "NIFTY " + (marketOpen() ? "today" : dayLabel(closeSessionDay(now)));
  var showBrk = brkAll.some(function(b){ return b.kind == "up" || b.kind == "down"; }) || !!brkInfo;
  var ex = cal && cal.expiry && cal.expiry.status == "live" ? expiryLine(cal.expiry.items, now, wt) : null;
  var nextEx = null;
  if(ex && cal.expiry.items){
    var later = cal.expiry.items.filter(function(d){ return d > ex.date; }).sort()[0];
    if(later) nextEx = isoDayLabel(later);
  }
  var movers = scan && scan.movers ? scan.movers : [];
  var nMov = wide ? 5 : 3;
  var gain = gainLoseRows(movers, "gain", nMov), lose = gainLoseRows(movers, "lose", nMov);
  var hasMovers = movers.length > 0;

  // Taps: on PC each card opens its own page (Dec 25); the phone keeps its taps as they were.
  var go = {
    range:wide ? function(){ try{ window.dispatchEvent(new CustomEvent("bp_open_stock", { detail:{ sym:"NIFTY" } })); }catch(e){} } : function(){ goTab("markets"); },
    mood:function(){ goTab(wide ? "marketmood" : "markets"); },
    brk:function(){ goTab(wide ? "breakoutscan" : "scan"); },
    expiry:wide ? function(){ goTab("expirypage"); } : openOptions,
    candle:function(){ goTab("candle"); },
    movers:function(){ goTab("markets"); }
  };
  var card = {
    mood:mood ? <MoodCard key="mood" c={c} tx={tx} m={mood} wide={wide} go={go.mood}/> : null,
    range:range ? <RangeCard key="range" c={c} tx={tx} r={range} wide={wide} go={go.range}/> : null,
    brk:showBrk ? <BreakoutsCard key="brk" c={c} items={brkAll} info={brkInfo} rows={wide ? 6 : 3} wide={wide} go={go.brk}/> : null,
    candle:candle ? <CandleCard key="candle" c={c} k={candle} label={candleLabel} wide={wide} go={go.candle}/> : null,
    expiry:ex ? <ExpiryCard key="expiry" c={c} ex={ex} next={nextEx} title={wt.expiryTitle} wide={wide} go={go.expiry}/> : null,
    movers:hasMovers ? <MoversCard key="movers" c={c} gain={gain} lose={lose} wide={wide} onStock={openStock} go={go.movers}/> : null
  };

  // Dec 28 (his ask). Laptop: 3 columns, the whole Home on one screen at 1366 x 768 (100% zoom):
  //   1 Market Mood + Expiry Countdown | 2 Range Intelligence + Candle Psychology |
  //   3 Breakouts + Top Gainers / Losers; then one line of 3 Latest News headlines.
  // Phone: one small card per feature; Market Mood, Range Intelligence and Breakouts (top 3) come
  // first, so they show without scrolling. The rest of the old Home (Why is it moving?, Results
  // Today, Options / Alerts / Big Deals) stays on the phone, under the news.
  if(wide){
    var cols = [[card.mood, card.expiry], [card.range, card.candle], [card.brk, card.movers]];
    return (
      <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",flex:"1 1 auto",width:"100%",minWidth:0,paddingBottom:4}}>
        <section data-testid="home-grid" aria-label="Home features"
          style={{flex:"1 1 auto",maxHeight:500,display:"grid",gridTemplateColumns:"repeat(3, minmax(0, 1fr))",gridTemplateRows:"minmax(min-content, 1fr) minmax(min-content, 1fr)",gridAutoFlow:"column",gap:10,padding:"10px 20px 2px",boxSizing:"border-box",width:"100%"}}>
          {cols.map(function(col, i){ return [<div key={"a" + i} style={{display:"flex",minWidth:0}}>{col[0]}</div>, <div key={"b" + i} style={{display:"flex",minWidth:0}}>{col[1]}</div>]; })}
        </section>
        <HomeNewsLine setTab={goTab} wide={true}/>
      </div>
    );
  }
  return (
    <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",width:"100%",minWidth:0,paddingBottom:24}}>
      <section data-testid="home-grid" aria-label="Home features" style={{display:"grid",gridTemplateColumns:"minmax(0, 1fr)",gap:8,padding:"8px 10px 0",boxSizing:"border-box",width:"100%"}}>
        {[card.mood, card.range, card.brk, card.candle, card.expiry, card.movers]}
      </section>
      <HomeNewsLine setTab={goTab} wide={false}/>
      <HomeWhyMoving onStock={openStock} wide={false}/>
      <HomeResultsOnly onOptions={openOptions} onStock={openStock} setTab={goTab}/>
      <HomeBottomFeatures setTab={goTab} onOptions={openOptions} onStock={openStock} wide={false}/>
    </div>
  );
}
