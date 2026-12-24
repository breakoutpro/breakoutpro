import { useRef, useCallback } from "react";
import { useScannerData } from "./hooks/useScannerData";
import HomeLanding from "./HomeLanding";
import HomeEditorial from "./HomeEditorial";
import HomeSignalRows from "./HomeSignalRows";

// BreakoutPro - home/HomeHub.jsx
// The body of Home, shared by Mobile, Tablet, Laptop and Desktop.
//   Before login: HomeLanding (about the app, feature tiles, why choose),
//   with no market data (Dec 18 follow-up).
//   After login (Dec 24, his ask: Bloomberg India front page, zero box clutter):
//     1 HomeEditorial: one full-width featured story (photo, time, bold headline, NSE stock pill),
//       then flat news rows with square photos and stock pills
//     2 HomeSignalRows: Live Breakout Signals and Bullish Swing Picks as borderless rows
//       (a row opens Range Intelligence; the heads link to Scanner, Swing and Scalper Mode)
//   Phone / tablet: one column. Laptop / desktop: news 65% | rows 35%.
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
  var scan = useScannerData();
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
  var rows = <HomeSignalRows scan={scan} onStock={openRange} setTab={goTab} onScalp={scalp} isPrem={!!(props.isPrem || props.isAdmin)} max={5}/>;
  var news = <HomeEditorial news={props.news} onStock={props.onStock} setTab={props.setTab} wide={!mobile && props.variant != "tablet"}/>;
  if(mobile || props.variant == "tablet"){
    return <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",width:"100%",minWidth:0}}>{news}<div style={{marginTop:6}}>{rows}</div></div>;
  }
  // Laptop / desktop: news 65% | signal rows 35%, like a Bloomberg front page.
  return (
    <div data-testid="home-hub" style={{display:"grid",gridTemplateColumns:"minmax(0, 65fr) minmax(320px, 35fr)",gap:28,padding:"14px 20px 0",width:"100%",boxSizing:"border-box",alignItems:"start"}}>
      {news}
      <div style={{minWidth:0}}>{rows}</div>
    </div>
  );
}
