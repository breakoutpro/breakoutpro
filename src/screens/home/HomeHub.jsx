import { useRef, useCallback } from "react";
import { useScannerData } from "./hooks/useScannerData";
import HomeLanding from "./HomeLanding";
import HomeFeatureGrid from "./HomeFeatureGrid";
import HomeBreakoutRadar from "./HomeBreakoutRadar";
import HomeMarketPulse from "./HomeMarketPulse";
import HomeSwingCard from "./HomeSwingCard";

// BreakoutPro - home/HomeHub.jsx
// The body of Home, shared by Mobile, Tablet, Laptop and Desktop.
//   Before login: HomeLanding (about the app, feature tiles, why choose),
//   with no market data (Dec 18 follow-up).
//   After login (Dec 18, his asks: an institutional terminal, no clutter):
//     1 one compact row of the 3 core tools (HomeFeatureGrid): Scalper
//       Mode, Options Intelligence, Voice Alerts (Live Scanner is not a card:
//       the movers card below shows the same data and opens it)
//     2 AI Market Pulse as a one-row strip (NIFTY vs CPR, FII / DII net,
//       PCR; data only)
//     3 two equal cards, top 2 stocks each: Live Breakout Signals |
//       Bullish Swing Picks (Dec 22 launch names). A stock opens Scalper Mode; the card
//       or "View All" opens the full scanner / swing table.
//   The Daily Market Banner (Download / Share) is NOT on Home: it has its
//   own admin-only menu entry (DailyBannerScreen).
//   The index strip, the breaking news line and the one top nav row sit above
//   (layout files). Secondary tools live in the More menu.
// Breakout Pro is analysis and education, not a brokerage: no order
// buttons, no Bullish / Bearish or buy / sell wording.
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
  var scan = useScannerData();
  var gap = mobile ? 8 : 12;
  // Dec 22 (speed): stable callbacks, so the memoized cards below do not
  // re-render every time the app re-renders (index ticks every 10 s).
  var pr = useRef(props);
  pr.current = props;
  var openStock = useCallback(function(sym){
    var p = pr.current;
    if(p.onScalp){ p.onScalp(sym); return; }
    if(p.onStock) p.onStock({ sym:sym });
  }, []);
  // Dec 22: a tap on a Live Breakout Signals row opens Range Intelligence; its Chart button keeps Scalper Mode.
  var openRange = useCallback(function(sym){
    var p = pr.current;
    if(p.onStock){ p.onStock({ sym:sym }); return; }
    if(p.onScalp) p.onScalp(sym);
  }, []);
  var goTab = useCallback(function(t){ if(pr.current.setTab) pr.current.setTab(t); }, []);
  return (
    <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",gap:gap,width:"100%",minWidth:0}}>
      <HomeFeatureGrid variant={props.variant} setTab={props.setTab} onOptions={props.onOptions} onScalp={props.onScalp ? function(){ props.onScalp(); } : null}/>
      <HomeMarketPulse mm={props.mm} scan={scan} setTab={props.setTab} compact={mobile}/>
      <div data-testid="home-live-view" style={{display:"grid",gridTemplateColumns:mobile ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))",gap:gap,alignItems:"stretch"}}>
        <HomeBreakoutRadar scan={scan} onStock={openRange} onChart={openStock} setTab={goTab} max={2} compact={mobile} fill={true} title="Live Breakout Signals" openLabel="Chart"/>
        <HomeSwingCard scan={scan} onStock={openStock} setTab={goTab} max={2} compact={mobile} isPrem={!!(props.isPrem || props.isAdmin)}/>
      </div>
    </div>
  );
}
