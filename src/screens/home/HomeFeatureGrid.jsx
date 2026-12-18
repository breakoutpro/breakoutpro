import { useTheme } from "../../theme/ThemeProvider";
import { FeatureTile, FEATURE_COLORS } from "../../brand/FeatureIcons";

// BreakoutPro - home/HomeFeatureGrid.jsx
// Logged-in Home: ONE compact row of the 4 core live tools (Dec 18, his
// ask): Scalper Mode, Live Scanner, Options Intelligence, Voice Alerts.
// A tap opens the full screen. Charts sit inside Scalper Mode. Paper
// Trading, Trading Journal, Heatmap, Economic Calendar, Tools Hub and Learn
// live in the top "More" menu (laptop) and the side menu (phone), not here.
// Dec 18 (round 5): Live Scanner is no longer a card here, because the
// "Top Live Breakouts / Movers" card under it shows the same data and opens
// the full scanner. 3 core tools remain. Laptop / tablet: 3 across. Phone: 3
// across, icon over title, no description (fits 360 px).
// Dec 18 follow-up: same look as the panels under them (square-ish corners,
// a 2px coloured top rule, one title size, no shadow) and an "Open" mark so
// it is clear one tap opens the tool straight away.
// props: setTab, onOptions, onScalp, variant
// Rules: no backtick, no triple-equals, ASCII only.

export var HOME_FEATURES = [
  { id:"scalper", tab:"scalper", title:"Scalper Mode", text:"Intraday charts, pivot levels & indicators" },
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
    <div data-testid="home-feature-grid" style={{display:"grid",gridTemplateColumns:"repeat(" + HOME_FEATURES.length + ", minmax(0, 1fr))",gap:mobile ? 8 : 12}}>
      {HOME_FEATURES.map(function(f){
        var col = FEATURE_COLORS[f.id] || c.blue;
        return (
          <button key={f.id} type="button" data-testid="home-feature" onClick={function(){ open(f); }} aria-label={"Open " + f.title}
            style={{display:"flex",flexDirection:mobile ? "column" : "row",alignItems:"center",gap:mobile ? 5 : 10,background:c.card,border:"1px solid " + c.border,borderTop:"2px solid " + col,borderRadius:6,padding:mobile ? "8px 4px" : "10px 12px",cursor:"pointer",textAlign:mobile ? "center" : "left",fontFamily:"inherit",minWidth:0,boxSizing:"border-box",width:"100%"}}>
            <FeatureTile id={f.id} size={mobile ? 28 : 34}/>
            <span style={{display:"flex",flexDirection:"column",gap:2,minWidth:0,flex:1,width:mobile ? "100%" : "auto"}}>
              <span style={{fontSize:mobile ? 12 : 13,fontWeight:800,color:c.text1,lineHeight:1.2,whiteSpace:mobile ? "normal" : "nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{f.title}</span>
              {mobile ? null : <span style={{fontSize:11,color:c.text2,lineHeight:1.3,fontWeight:500,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical"}}>{f.text}</span>}
            </span>
            {mobile ? null : <span aria-hidden="true" style={{flexShrink:0,fontSize:11,fontWeight:800,color:c.blue,whiteSpace:"nowrap"}}>Open &#8250;</span>}
          </button>
        );
      })}
    </div>
  );
}
