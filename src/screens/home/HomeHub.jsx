import { useRef, useCallback, useMemo } from "react";
import { useScannerData } from "./hooks/useScannerData";
import HomeLanding from "./HomeLanding";
import HomeRangeMoodRow from "./HomeRangeMoodRow";
import HomeExpiryResultsRow from "./HomeTopRows";
import HomeWhyMoving from "./HomeWhyMoving";
import HomeBottomFeatures from "./HomeBottomFeatures";
import { useLiveScan } from "../../market/useLiveScan";
import { todayBreakouts } from "../../market/liveScan.js";

// BreakoutPro - home/HomeHub.jsx
// The body of Home, shared by Mobile, Tablet, Laptop and Desktop.
//   Before login: HomeLanding (about the app), with no market data.
//   After login (Dec 25, his ask: the old cards, colours and spacing, in this order):
//     1 TOP: the market cards NIFTY | SENSEX | BANKNIFTY (TopSecurities home, drawn by the layout file)
//     2 FEATURES: Range | Mood | Breakouts (HomeRangeMoodRow), then Expiry Countdown | Results Today
//     3 MIDDLE: "Why is it moving?" cards, on Home itself
//     4 BOTTOM: Smart Scanners | Options Intelligence / Smart Alerts | Big Deals
//   A card or section with no real data is not drawn. English only. Volume is "4.7x normal".
// Breakout Pro is analysis and education, not a brokerage: no order buttons, no buy / sell / target
// wording (a Big Deal row says who bought or sold, as the exchange file gives it).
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
  // The scanner tags are re-worked from the ONE live quote (market/liveScan.js), so Breakouts never
  // reads the day before.
  var scan = useLiveScan(useScannerData());
  var brk = useMemo(function(){ return todayBreakouts(scan, 50); }, [scan]);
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
  return (
    <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",width:"100%",minWidth:0}}>
      <HomeRangeMoodRow mm={props.mm} breakouts={brk} setTab={goTab} wide={wide}/>
      <HomeExpiryResultsRow onOptions={openOptions} onStock={openStock} wide={wide}/>
      <HomeWhyMoving onStock={openStock} wide={wide} cols={props.variant == "desktop" ? 3 : 2}/>
      <HomeBottomFeatures setTab={goTab} onOptions={openOptions} onStock={openStock} wide={wide}/>
    </div>
  );
}
