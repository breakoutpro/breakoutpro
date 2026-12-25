import { useRef, useCallback, useMemo } from "react";
import { useScannerData } from "./hooks/useScannerData";
import HomeLanding from "./HomeLanding";
import HomeTicker from "./HomeTicker";
import { HomeRow1, HomeRow2 } from "./HomeTopRows";
import HomeWhyMoving from "./HomeWhyMoving";
import HomeBottomFeatures from "./HomeBottomFeatures";
import { useLiveScan } from "../../market/useLiveScan";
import { todayBreakouts } from "../../market/liveScan.js";

// BreakoutPro - home/HomeHub.jsx
// The body of Home, shared by Mobile, Tablet, Laptop and Desktop.
//   Before login: HomeLanding (about the app), with no market data.
//   After login (Dec 25, his ask, in this exact order):
//     1 TOP:    HomeTicker (NIFTY, BANKNIFTY, LIVE / Market Closed), HomeRow1 (Range | Mood |
//               Breakouts), HomeRow2 (Expiry Countdown | Results Today)
//     2 MIDDLE: HomeWhyMoving ("Why is it moving?" cards, confirmed reasons only)
//     3 BOTTOM: HomeBottomFeatures (Smart Scanners, Options Intelligence, Smart Alerts, Big Deals)
//   The phone's first screen shows the top part and the start of "Why is it moving?"; the bottom
//   features come on scroll. Any section with no real data is not drawn.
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
  // Dec 24 (his ask): the scanner tags are re-worked from the ONE live quote (market/liveScan.js),
  // so Breakouts never reads the day before.
  var scan = useLiveScan(useScannerData());
  var brk = useMemo(function(){ return todayBreakouts(scan, 50); }, [scan]);
  // Stable callbacks, so the memoized sections do not re-render on every index tick.
  var pr = useRef(props);
  pr.current = props;
  var openStock = useCallback(function(s){
    var p = pr.current;
    var sym = s && s.sym ? s.sym : s;
    if(p.onStock){ p.onStock({ sym:sym, name:s && s.name ? s.name : undefined }); return; }
    if(p.onScalp) p.onScalp(sym);
  }, []);
  var goTab = useCallback(function(t){ if(pr.current.setTab) pr.current.setTab(t); }, []);
  var openOptions = useCallback(function(){ var p = pr.current; if(p.onOptions) p.onOptions(); else if(p.setTab) p.setTab("optionsintelpro"); }, []);
  // Dec 25 (his order, nothing else on Home):
  //   1 TOP     - live ticker; Row 1 Range | Mood | Breakouts; Row 2 Expiry Countdown | Results Today
  //   2 MIDDLE  - "Why is it moving?"
  //   3 BOTTOM  - Smart Scanners, Options Intelligence, Smart Alerts, Big Deals (Bulk / Block)
  // The one footer line ("Real data. Nothing invented. No fake tips.") is the shell footer on Home.
  return (
    <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",width:"100%",minWidth:0}}>
      <HomeTicker mm={props.mm} wide={wide}/>
      <HomeRow1 mm={props.mm} breakouts={brk} setTab={goTab} wide={wide}/>
      <HomeRow2 setTab={goTab} onOptions={openOptions} onStock={openStock} wide={wide}/>
      <HomeWhyMoving onStock={openStock} wide={wide} cols={props.variant == "desktop" ? 3 : 2}/>
      <HomeBottomFeatures setTab={goTab} onOptions={openOptions} onStock={openStock} wide={wide}/>
    </div>
  );
}
