import { useScannerData } from "./hooks/useScannerData";
import HomeLanding from "./HomeLanding";
import HomeFeatureGrid from "./HomeFeatureGrid";
import HomeBreakoutRadar from "./HomeBreakoutRadar";
import HomeMarketPulse from "./HomeMarketPulse";
import HomeDailyBanner from "./HomeDailyBanner";

// BreakoutPro - home/HomeHub.jsx
// The body of Home, shared by Mobile, Tablet, Laptop and Desktop.
//   Before login: HomeLanding (about the app, feature tiles, why choose),
//   with no market data (Dec 18 follow-up).
//   After login (Dec 18, his ask: an institutional terminal, no clutter):
//     1 one compact row of the 4 core tools (HomeFeatureGrid): Scalper
//       Mode, Live Scanner, Options Intelligence, Voice Alerts
//     2 two columns of live data: Top Live Breakouts / Movers (top 5 with
//       LTP, % change and a data tag; a tap opens Scalper Mode) | AI Market
//       Pulse (NIFTY vs CPR, FII / DII flow, PCR; data only)
//     3 the Daily Market Banner bar (Download / Share), admins only
//   The index strip, the breaking news line and the top tabs sit above
//   (layout files). Secondary tools live in the More menu.
// Breakout Pro is analysis and education, not a brokerage: no order
// buttons, no Bullish / Bearish or buy / sell wording.
// props: variant, mm, setTab, onStock, onScalp, onOptions, user, isAdmin, onLogin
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
  function openStock(sym){
    if(props.onScalp){ props.onScalp(sym); return; }
    if(props.onStock) props.onStock({ sym:sym });
  }
  return (
    <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",gap:gap,width:"100%",minWidth:0}}>
      <HomeFeatureGrid variant={props.variant} setTab={props.setTab} onOptions={props.onOptions} onScalp={props.onScalp ? function(){ props.onScalp(); } : null}/>
      <div data-testid="home-live-view" style={{display:"grid",gridTemplateColumns:mobile ? "minmax(0, 1fr)" : "minmax(0, 1.25fr) minmax(0, 1fr)",gap:gap,alignItems:"stretch"}}>
        <HomeBreakoutRadar scan={scan} onStock={openStock} setTab={props.setTab} max={5} compact={mobile} fill={true} title="Top Live Breakouts / Movers" openLabel="Chart"/>
        <HomeMarketPulse mm={props.mm} scan={scan} setTab={props.setTab}/>
      </div>
      {props.isAdmin ? <div data-testid="home-admin-banner"><HomeDailyBanner compact={mobile}/></div> : null}
    </div>
  );
}
