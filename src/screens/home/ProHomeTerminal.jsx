import { useTheme } from "../../theme/ThemeProvider";
import { useSharedMood } from "../../state/sharedMood";
import { useMarketMood } from "../../hooks/useMarketMood";
import MarketStatusDot from "../../components/MarketStatusDot";
import AuthButton from "../../components/AuthButton";
import IndexStrip from "../../components/IndexStrip";
import MarketNewsTicker from "../../components/MarketNewsTicker";
import HomeHub from "./HomeHub";
import MainNav from "../../components/MainNav";

// BreakoutPro - ProHomeTerminal.jsx
// ONE shared Home for Tablet / Laptop / Desktop (the EquityHome* wrappers
// pass variant="tablet" | "laptop" | "desktop"). Mobile uses the same
// Market Intelligence body in EquityHomeMobile.jsx.
//
// Dec 18 follow-up (his feedback): Home is clear and simple and fits a
// laptop at 100% zoom. Before login: only the short about-the-app landing
// (no index ticker, no news); the one Login button is in the top header.
// After login: the one nav row (in the header on laptop), the slim index ticker, the breaking news line and
// the feature grid (HomeHub). Language lives in Settings only.
// DATA RULES (nothing invented):
//  - Indices: the ONE app-wide market feed (MoodProvider). Outside the app
//    shell (no provider) it starts its own useMarketMood.
//  - Radar, breadth, CPR: the shared live scanner store (/api/scanner-data).
//    Options: the real option chain. FII / DII: NSE daily report. Missing
//    data -> "Data unavailable".
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

export default function ProHomeTerminal(props){
  var shared = useSharedMood();
  if(shared) return <Terminal {...props} mm={shared}/>;
  return <OwnFeed {...props}/>;
}

function OwnFeed(props){
  var mm = useMarketMood();
  return <Terminal {...props} mm={mm}/>;
}

function Terminal(props){
  var c = useTheme().c;
  var tablet = props.variant=="tablet";
  var setTab = props.setTab || function(){};
  var mm = props.mm;

  return (
    <div data-testid="pro-home" style={{background:c.bg,width:"100%",boxSizing:"border-box",padding:"6px 10px 12px",fontFamily:"'Inter',Arial,sans-serif",color:c.text1}}>
      {/* Dec 18: ONE nav row. Laptop / desktop: it is in the top header. Tablet: drawn here. */}
      {props.user && tablet ? <div style={{marginBottom:8}}><MainNav variant="row" tab="home" setTab={setTab} isAdmin={props.isAdmin} onMore={props.onMenu}/></div> : null}
      <div style={{display:"flex",gap:8,marginBottom:6,alignItems:"stretch",justifyContent:"flex-end",minWidth:0}}>
        {props.user ? <IndexStrip mm={mm} slim={true} setTab={setTab}/> : null}
        {tablet && !props.user && props.onLogin ? <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}><AuthButton height={28} fontSize={11} onClick={props.onLogin}/></div> : null}
        {tablet && props.user ? <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}><MarketStatusDot compact={true} fontSize={11}/></div> : null}
      </div>
      {props.user ? <MarketNewsTicker radius={6} mb={8}/> : null}
      <HomeHub variant={props.variant} mm={mm} setTab={setTab} onStock={props.onStock} onScalp={props.onScalp} onOptions={props.onOptions} user={props.user} isPrem={props.isPrem} isAdmin={props.isAdmin} onLogin={props.onLogin}/>
    </div>
  );
}
