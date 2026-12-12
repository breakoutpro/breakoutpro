import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useResponsive } from "../../hooks/useResponsive";
import { useSharedMood } from "../../state/sharedMood";
import { useMarketMood } from "../../hooks/useMarketMood";
import { useScannerData } from "./hooks/useScannerData";
import { useSmartAlerts } from "../../hooks/useSmartAlerts";
import LangSwitch from "../../components/LangSwitch";
import IndexStrip from "../../components/IndexStrip";
import MarketNewsTicker from "../../components/MarketNewsTicker";
import { istStatus, SENT_YELLOW } from "./HomeUi";
import HomeBreadthBar from "./HomeBreadthBar";
import HomeHeroSearch from "./HomeHeroSearch";
import HomeNiftyHeatmap from "./HomeNiftyHeatmap";
import HomeSectorHeatmap from "./HomeSectorHeatmap";
import HomeTopMovers from "./HomeTopMovers";

// BreakoutPro - ProHomeTerminal.jsx
// ONE shared Home for Tablet / Laptop / Desktop (the EquityHome* wrappers
// pass variant="tablet" | "laptop" | "desktop"). Mobile uses the same
// sections in EquityHomeMobile.jsx.
//
// Clean, above-the-fold layout (ScanX-style clarity):
//   1 index strip  - NIFTY 50 | BANK NIFTY | SENSEX | INDIA VIX | GIFT NIFTY |
//                    CRUDE OIL + market status + Alert Radar toggle
//   2 hero search  - search any stock + quick chips (RELIANCE, HDFCBANK, TCS,
//                    ICICIBANK, INFY) -> 360 view in one click
//   3 news ticker  - Indian share-market breaking news
//   4 breadth bar  - advance / decline (tap = split view)
//   5 grid         - desktop (xl+): Nifty 50 Heatmap | Sector Heatmap |
//                    Top 5 Breakout Movers; laptop (lg): heatmap | sector +
//                    movers; tablet: heatmap, then sector | movers.
// No Scalper button here: the ONE Scalper button is in the main navigation.
// Heavy tables (setups, CPR, options tiles, mode panels) live on the Scanner
// and Options tabs. No disclaimer here: the app shell shows the single one.
//
// DATA RULES (nothing invented):
//  - Indices: the ONE app-wide market feed (MoodProvider). Outside the app
//    shell (no provider) it starts its own useMarketMood.
//  - Heatmaps, movers, breadth, chip % changes: the shared live scanner
//    store (/api/scanner-data). Missing data -> "Data unavailable".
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

// Market status + Alert Radar toggle (no trade or Scalper button).
export function StatusBox(props){
  var c = useTheme().c;
  var GREEN = c.up, RED = c.down;
  var radar = props.radar;
  var [status, setStatus] = useState(istStatus());
  useEffect(function(){
    var t = setInterval(function(){ setStatus(istStatus()); }, 30000);
    return function(){ clearInterval(t); };
  }, []);
  var statusColor = status.key=="OPEN" ? GREEN : (status.key=="PRE" ? SENT_YELLOW : RED);
  return (
    <div style={{display:"flex",alignItems:"center",gap:8,background:c.card,border:"1px solid "+c.border,borderRadius:props.radius != null ? props.radius : 8,padding:props.slim ? "5px 8px" : "6px 10px",flexShrink:0,boxSizing:"border-box"}}>
      <div style={{display:"flex",alignItems:"center",gap:6,minWidth:0,flex:props.slim ? 1 : "none"}}>
        <span style={{width:8,height:8,borderRadius:"50%",background:statusColor,flexShrink:0}}></span>
        <div style={{minWidth:0}}>
          <div style={{fontSize:11,fontWeight:800,color:statusColor,whiteSpace:"nowrap"}}>{status.label}</div>
          <div style={{fontSize:9,color:c.text3,whiteSpace:"nowrap"}}>{status.sub}</div>
        </div>
      </div>
      {radar ? (
        <button onClick={radar.toggle} aria-pressed={radar.enabled} style={{display:"flex",alignItems:"center",gap:5,background:"none",border:"1px solid "+(radar.enabled?GREEN:c.border),borderRadius:14,padding:"4px 9px",cursor:"pointer",flexShrink:0}}>
          <span style={{width:22,height:12,borderRadius:8,background:radar.enabled?GREEN:c.text3,position:"relative",display:"inline-block"}}>
            <span style={{position:"absolute",top:1,left:radar.enabled?11:1,width:10,height:10,borderRadius:"50%",background:"#FFFFFF"}}></span>
          </span>
          <span style={{fontSize:10,fontWeight:800,color:radar.enabled?GREEN:c.text2,whiteSpace:"nowrap"}}>Alert Radar {radar.enabled?"ON":"OFF"}</span>
        </button>
      ) : null}
      {props.extra || null}
    </div>
  );
}

function Terminal(props){
  var c = useTheme().c;
  var bp = useResponsive().breakpoint;
  var tablet = props.variant=="tablet";
  var three = !tablet && bp!="lg";
  var setTab = props.setTab || function(){};
  var onStock = function(sym){ if(props.onStock) props.onStock({sym:sym}); };
  var mm = props.mm;
  var radar = useSmartAlerts();
  var scan = useScannerData();

  var heat = <HomeNiftyHeatmap scan={scan} onStock={onStock} cols={10} tileH={three ? 52 : 48} showLtp={three}/>;
  var sector = <HomeSectorHeatmap scan={scan} setTab={setTab} cols={2} tileH={three ? 56 : 50}/>;
  var movers = <HomeTopMovers scan={scan} onStock={onStock} setTab={setTab}/>;

  var grid;
  if(three){
    grid = (
      <div style={{display:"grid",gridTemplateColumns:"minmax(0,1.6fr) minmax(0,0.85fr) minmax(0,0.95fr)",gap:8,alignItems:"start"}}>
        {heat}{sector}{movers}
      </div>
    );
  } else if(!tablet){
    grid = (
      <div style={{display:"grid",gridTemplateColumns:"minmax(0,1.45fr) minmax(0,1fr)",gap:8,alignItems:"start"}}>
        {heat}
        <div style={{display:"flex",flexDirection:"column",gap:8,minWidth:0}}>{sector}{movers}</div>
      </div>
    );
  } else {
    grid = (
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {heat}
        <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:8,alignItems:"start"}}>{sector}{movers}</div>
      </div>
    );
  }

  return (
    <div data-testid="pro-home" style={{background:c.bg,width:"100%",boxSizing:"border-box",padding:"8px 12px 12px",fontFamily:"'Inter',Arial,sans-serif",color:c.text1}}>
      <div style={{display:"flex",gap:8,marginBottom:4,flexWrap:tablet?"wrap":"nowrap",alignItems:"stretch"}}>
        <div style={{flex:1,minWidth:0}}><IndexStrip mm={mm} wide={true} setTab={setTab}/></div>
        <StatusBox radar={radar} radius={6} extra={tablet ? <LangSwitch/> : null}/>
      </div>
      <HomeHeroSearch scan={scan} onStock={onStock} size={tablet ? "sm" : "lg"}/>
      <MarketNewsTicker radius={6} mb={8}/>
      <HomeBreadthBar scan={scan} radius={6} onStock={onStock}/>
      {grid}
    </div>
  );
}
