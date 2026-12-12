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
import HomeCprCard from "./HomeCprCard";
import { MoodStrip, AudioBrief } from "./HomeMoodBrief";
import { SebiRaBanner } from "./HomeCompactBanners";
import HomeBreadthBar from "./HomeBreadthBar";
import HomeModePills from "./HomeModePills";
import HomeMoversCard from "./HomeMoversCard";
import HomeSetupsCard from "./HomeSetupsCard";
import HomeOptionsPro from "./HomeOptionsPro";

// BreakoutPro - ProHomeTerminal.jsx
// ONE shared Pro-terminal Home for Tablet / Laptop / Desktop (the three
// EquityHome* wrappers pass variant="tablet" | "laptop" | "desktop").
// Mobile keeps its own stacked layout with the same shared sections.
//
// Layout, full browser width (no max-width cap):
//   top strip  - NIFTY 50 | BANK NIFTY | SENSEX | INDIA VIX | GIFT NIFTY |
//                CRUDE OIL + market status / Alert Radar / Launch Scalper
//   ticker     - share-market-only breaking news (/api/news?scope=india)
//   breadth    - NSE Market Breadth bar; click opens the advancing (green)
//                / declining (red) split view
//   mode pills + AI Market Mood
//   grid       - desktop (xl and up): 3 dense columns
//                  1) Breakout Setups + Gainers / Losers / Volume Shockers
//                  2) Options Intelligence Pro + CPR Narrow Watchlist
//                  3) Audio Brief + SEBI RA Insights
//                laptop (lg): 2 columns (column 3 stacks under column 2)
//                tablet: 1 column
//
// DATA RULES (nothing invented):
//  - Indices / mood: the ONE app-wide market feed (App.jsx useMarketMood,
//    shared through MoodProvider) so Home, Scanner, Options and AI show
//    the same prices, % change and timestamps. Only when rendered outside
//    the app shell (no provider) does it start its own useMarketMood.
//  - Setups, breadth, movers, CPR, mode panels: the shared live scanner
//    store (/api/scanner-data, all NIFTY 50 stocks, daily candles).
//  - Options widget: real option chain or "Data unavailable".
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
  var CARD = c.card, BD = c.border, BLUE = c.blue, GREEN = c.up, RED = c.down;
  var T2 = c.text2, T3 = c.text3;
  var bp = useResponsive().breakpoint;
  var stacked = props.variant=="tablet";
  var three = !stacked && bp!="lg";
  var setTab = props.setTab || function(){};
  var onScalp = function(sym){
    if(props.onScalp) props.onScalp(sym);
    else setTab("scalper");
  };
  var onStock = function(sym){ if(props.onStock) props.onStock({sym:sym}); };
  var onOptions = function(id){ if(props.onOptions) props.onOptions(id); else setTab("optionsintelpro"); };
  var mm = props.mm;
  var radar = useSmartAlerts();
  var scan = useScannerData();

  var [status, setStatus] = useState(istStatus());
  useEffect(function(){
    var t = setInterval(function(){ setStatus(istStatus()); }, 30000);
    return function(){ clearInterval(t); };
  }, []);
  var statusColor = status.key=="OPEN" ? GREEN : (status.key=="PRE" ? SENT_YELLOW : RED);

  var cols = stacked ? "minmax(0,1fr)" : (three ? "minmax(0,1.3fr) minmax(0,1fr) minmax(0,0.78fr)" : "minmax(0,1.25fr) minmax(0,1fr)");
  var colStyle = {display:"flex",flexDirection:"column",gap:8,minWidth:0};
  var side = [
    <AudioBrief key="ab" mm={mm} radius={6}/>,
    <SebiRaBanner key="sr" radius={6} mb={0}/>
  ];

  return (
    <div style={{background:c.bg,width:"100%",boxSizing:"border-box",padding:"8px 12px 10px",fontFamily:"'Inter',Arial,sans-serif",color:c.text1}}>

      {/* TOP STRIP: 6 market cards + market/radar/scalper bar */}
      <div style={{display:"flex",gap:8,marginBottom:6,flexWrap:stacked?"wrap":"nowrap",alignItems:"stretch"}}>
        <div style={{flex:1,minWidth:0}}><IndexStrip mm={mm} wide={true} setTab={setTab}/></div>
        <div style={{display:"flex",alignItems:"center",gap:8,background:CARD,border:"1px solid "+BD,borderRadius:6,padding:"6px 10px",flexShrink:0}}>
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            <span style={{width:8,height:8,borderRadius:"50%",background:statusColor}}></span>
            <div>
              <div style={{fontSize:11,fontWeight:800,color:statusColor,whiteSpace:"nowrap"}}>{status.label}</div>
              <div style={{fontSize:9,color:T3,whiteSpace:"nowrap"}}>{status.sub}</div>
            </div>
          </div>
          <button onClick={radar.toggle} aria-pressed={radar.enabled} style={{display:"flex",alignItems:"center",gap:5,background:"none",border:"1px solid "+(radar.enabled?GREEN:BD),borderRadius:14,padding:"4px 9px",cursor:"pointer"}}>
            <span style={{width:22,height:12,borderRadius:8,background:radar.enabled?GREEN:T3,position:"relative",display:"inline-block"}}>
              <span style={{position:"absolute",top:1,left:radar.enabled?11:1,width:10,height:10,borderRadius:"50%",background:"#FFFFFF"}}></span>
            </span>
            <span style={{fontSize:10,fontWeight:800,color:radar.enabled?GREEN:T2,whiteSpace:"nowrap"}}>Alert Radar {radar.enabled?"ON":"OFF"}</span>
          </button>
          <button onClick={function(){onScalp("NIFTY");}} style={{background:BLUE,border:"none",borderRadius:6,padding:"7px 10px",cursor:"pointer",fontSize:11,fontWeight:800,color:"#FFFFFF",whiteSpace:"nowrap"}}>Launch Scalper &#9889;</button>
          {stacked ? <LangSwitch/> : null}
        </div>
      </div>

      <MarketNewsTicker radius={6} mb={8}/>

      <HomeBreadthBar scan={scan} radius={6} onStock={onStock}/>
      <HomeModePills scan={scan} onScalp={onScalp} setTab={setTab} wide={!stacked} radius={6}/>

      <MoodStrip mm={mm} setTab={setTab} wide={true} radius={6}/>

      {/* MAIN GRID */}
      <div style={{display:"grid",gridTemplateColumns:cols,gap:8,alignItems:"start",marginBottom:8}}>
        <div style={colStyle}>
          <HomeSetupsCard scan={scan} onScalp={onScalp} setTab={setTab} rows={stacked ? 6 : 8}/>
          <HomeMoversCard scan={scan} onScalp={onScalp} radius={6} mb={0}/>
        </div>
        <div style={colStyle}>
          <HomeOptionsPro onOptions={onOptions} radius={6} mb={0}/>
          <HomeCprCard scan={scan} layout="table" radius={6} mb={0}/>
          {three ? null : side}
        </div>
        {three ? <div style={colStyle}>{side}</div> : null}
      </div>

      {/* SINGLE DISCLAIMER */}
      <div style={{fontSize:9,color:T3,lineHeight:1.45,textAlign:"center",padding:"2px 6px 0"}}>
        Breakout Pro is for education and information only and is not SEBI-registered investment advice.<br/>
        Markets carry risk; please consult a SEBI-registered adviser before trading.
      </div>
    </div>
  );
}
