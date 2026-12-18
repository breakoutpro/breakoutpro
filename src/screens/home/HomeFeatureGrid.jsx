import { useTheme } from "../../theme/ThemeProvider";
import { FeatureTile } from "../../brand/FeatureIcons";
import { BRAND } from "../../brand/brandMark";

// BreakoutPro - home/HomeFeatureGrid.jsx
// Logged-in Home: ONE compact row of the 4 core live tools (Dec 18, his
// ask): Scalper Mode, Live Scanner, Options Intelligence, Voice Alerts.
// A tap opens the full screen. Charts sit inside Scalper Mode. Paper
// Trading, Trading Journal, Heatmap, Economic Calendar, Tools Hub and Learn
// live in the top "More" menu (laptop) and the side menu (phone), not here.
// Laptop / tablet: 4 across. Phone: 2 x 2.
// props: setTab, onOptions, onScalp, variant
// Rules: no backtick, no triple-equals, ASCII only.

export var HOME_FEATURES = [
  { id:"scalper", tab:"scalper", title:"Scalper Mode", text:"Intraday charts, pivot levels & indicators" },
  { id:"scanners", tab:"scan", title:"Live Scanner", text:"Real-time breakout, RSI & volume scans" },
  { id:"options", tab:"optionsintelpro", title:"Options Intelligence", text:"Max pain, PCR & OI walls" },
  { id:"alerts", tab:"smartwatch", title:"Voice Alerts", text:"Watchlist alerts in Telugu, Hindi & English" }
];

export default function HomeFeatureGrid(props){
  var c = useTheme().c;
  var mobile = (props.variant || "desktop") == "mobile";
  function open(f){
    if(f.id == "options" && props.onOptions){ props.onOptions(); return; }
    if(f.id == "scalper" && props.onScalp){ props.onScalp(); return; }
    if(props.setTab) props.setTab(f.tab);
  }
  return (
    <div data-testid="home-feature-grid" style={{display:"grid",gridTemplateColumns:mobile ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))",gap:mobile ? 8 : 10}}>
      {HOME_FEATURES.map(function(f){
        return (
          <button key={f.id} data-testid="home-feature" onClick={function(){ open(f); }}
            style={{display:"flex",alignItems:"center",gap:mobile ? 9 : 12,background:c.card,border:"1px solid " + c.border,borderRadius:12,padding:mobile ? "10px 10px" : "12px 14px",cursor:"pointer",textAlign:"left",fontFamily:"inherit",minWidth:0,boxShadow:c.scheme == "light" ? "0 1px 3px rgba(15,23,42,0.06)" : "none"}}>
            <FeatureTile id={f.id} size={mobile ? 34 : 40}/>
            <span style={{display:"flex",flexDirection:"column",gap:3,minWidth:0}}>
              <span style={{fontFamily:BRAND.headFont,fontSize:mobile ? 13 : 15,fontWeight:800,color:c.text1,lineHeight:1.2}}>{f.title}</span>
              <span style={{fontSize:mobile ? 11 : 12,color:c.text2,lineHeight:1.3,fontWeight:500}}>{f.text}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
