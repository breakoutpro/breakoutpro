import { useTheme } from "../../theme/ThemeProvider";
import { FeatureTile } from "../../brand/FeatureIcons";
import { BRAND } from "../../brand/brandMark";

// BreakoutPro - home/HomeFeatureGrid.jsx
// Logged-in Home body (Dec 18 follow-up). Home shows only the feature
// entry points; a tap opens the full screen. Each feature has ONE home
// here: Indices, FII/DII and News are the top tabs, so they are not
// repeated as tiles, and the side menu does not repeat these tiles.
// Laptop / desktop: 6 across in 2 rows, so Home fits a laptop at 100% zoom.
// Tablet: 4 across. Mobile: 3 across, icon and name only.
// props: setTab, onOptions, variant
// Rules: no backtick, no triple-equals, ASCII only.

export var HOME_FEATURES = [
  { id:"scanners", tab:"scan", title:"Live Scanner", text:"Breakout, RSI, volume and gap scans" },
  { id:"options", tab:"options", title:"Options Intelligence", text:"Max pain, PCR, OI walls, IV" },
  { id:"scalper", tab:"scalper", title:"Scalper Mode", text:"Fast intraday levels and zones" },
  { id:"guardian", tab:"guardian", title:"AI Market Guardian", text:"AI reads the market data for you" },
  { id:"alerts", tab:"smartwatch", title:"Voice Alerts", text:"Watchlist candle and price alerts" },
  { id:"charts", tab:"chart", title:"Charts", text:"Candles, levels and R:R" },
  { id:"paper", tab:"paper", title:"Paper Trading", text:"Practise with virtual money" },
  { id:"journal", tab:"journal", title:"Trading Journal", text:"Win rate, P&L and mistakes" },
  { id:"heatmap", tab:"marketheatmap", title:"Heatmap", text:"NIFTY 50 and sector moves" },
  { id:"calendar", tab:"econcalendar", title:"Economic Calendar", text:"Expiry and event dates" },
  { id:"tools", tab:"tools", title:"Tools Hub", text:"Risk and position size calculators" },
  { id:"learn", tab:"academy", title:"Learn", text:"Lessons and quizzes" }
];

export default function HomeFeatureGrid(props){
  var c = useTheme().c;
  var v = props.variant || "desktop";
  var mobile = v == "mobile", tablet = v == "tablet";
  var cols = mobile ? 3 : (tablet ? 4 : 6);
  function open(f){
    if(f.tab == "options" && props.onOptions){ props.onOptions(); return; }
    if(props.setTab) props.setTab(f.tab == "options" ? "optionsintelpro" : f.tab);
  }
  return (
    <div data-testid="home-feature-grid" style={{display:"grid",gridTemplateColumns:"repeat(" + cols + ", minmax(0, 1fr))",gap:mobile ? 8 : 10}}>
      {HOME_FEATURES.map(function(f){
        return (
          <button key={f.id} data-testid="home-feature" onClick={function(){ open(f); }}
            style={{display:"flex",flexDirection:"column",alignItems:mobile ? "center" : "flex-start",gap:mobile ? 7 : 8,background:c.card,border:"1px solid " + c.border,borderRadius:14,padding:mobile ? "12px 6px" : "14px 14px",cursor:"pointer",textAlign:mobile ? "center" : "left",fontFamily:"inherit",minWidth:0,boxShadow:c.scheme == "light" ? "0 1px 3px rgba(15,23,42,0.06)" : "none"}}>
            <FeatureTile id={f.id} size={mobile ? 36 : 38}/>
            <span style={{fontFamily:BRAND.headFont,fontSize:mobile ? 12 : 14.5,fontWeight:800,color:c.text1,lineHeight:1.2}}>{f.title}</span>
            {mobile ? null : <span style={{fontSize:12,color:c.text2,lineHeight:1.35,fontWeight:500}}>{f.text}</span>}
          </button>
        );
      })}
    </div>
  );
}
