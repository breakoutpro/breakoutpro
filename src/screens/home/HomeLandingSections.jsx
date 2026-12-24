import { useTheme } from "../../theme/ThemeProvider";
import { FeatureTile, FeatureGlyph } from "../../brand/FeatureIcons";
import { BRAND } from "../../brand/brandMark";
import { accentParts } from "./homeLandingLang";

// BreakoutPro - home/HomeLandingSections.jsx
// Parts of the pre-login landing page (Dec 18 follow-up: short and simple,
// the same layout on phone and laptop):
//   LandingFeatureGrid 8 tiles, one per real feature group in the app, one
//                      short line each (Dec 24: no title above them, and they
//                      sit below the first screen, on scroll)
//   LandingWhy         "Why traders choose Breakout Pro?" in one wrapped row
// Wording is data-only (not SEBI registered): no buy / sell, signal, tip,
// prediction, profit or guaranteed words, no app store badges, no community
// or webinar claims. A tile tap opens the login (tools need login).
// Rules: no backtick, no triple-equals, ASCII only.

// Feature names and descriptions stay English in every language.
export var LANDING_FEATURES = [
  { id:"scanners", title:"Smart Scanners", text:"Breakout, RSI, volume and gap scans" },
  { id:"options", title:"Options Intelligence", text:"Max pain, PCR, OI walls and IV in one view" },
  { id:"ai", title:"AI Features", text:"AI briefing, AI Mentor and AI Market Guardian" },
  { id:"alerts", title:"Smart Alerts", text:"Price and candle alerts with voice in 3 languages" },
  { id:"paper", title:"Paper Trading", text:"Practise on live prices with virtual money" },
  { id:"journal", title:"Trading Journal", text:"Log trades, see your win rate and mistakes" },
  { id:"tools", title:"Tools Hub", text:"Risk calculator, CPR, pivots and heatmaps" },
  { id:"learn", title:"Learn & Academy", text:"Lessons and quizzes in Telugu, Hindi and English" }
];

// Draws "a [b] c" with the bracketed words in the accent colour.
export function Accent(props){
  return (
    <span>
      {accentParts(props.text).map(function(p, i){
        return <span key={i} style={p.hl ? { color:props.color } : null}>{p.t}</span>;
      })}
    </span>
  );
}

export function LandingTitle(props){
  var c = useTheme().c;
  return (
    <div style={{fontFamily:BRAND.headFont,fontSize:props.mobile ? 18 : 22,fontWeight:800,letterSpacing:-0.2,color:c.text1,lineHeight:1.2,textAlign:"center",marginBottom:props.mobile ? 10 : 14}}>
      <Accent text={props.text} color={c.blue}/>
    </div>
  );
}

export function LandingFeatureGrid(props){
  var c = useTheme().c;
  var mobile = !!props.mobile;
  var cols = mobile ? 2 : (props.tablet ? 3 : 4);
  return (
    <div>
      {props.title ? <LandingTitle text={props.title} mobile={mobile}/> : null}
      <div data-testid="landing-features" style={{display:"grid",gridTemplateColumns:"repeat(" + cols + ", minmax(0, 1fr))",gap:mobile ? 8 : 12}}>
        {LANDING_FEATURES.map(function(f){
          return (
            <button key={f.id} data-testid="landing-feature" onClick={props.onLogin} style={{display:"flex",flexDirection:"column",alignItems:"flex-start",gap:8,background:c.card,border:"1px solid " + c.border,borderRadius:14,padding:mobile ? "12px 11px" : "16px 16px",cursor:"pointer",textAlign:"left",fontFamily:"inherit",minWidth:0,boxShadow:c.scheme == "light" ? "0 1px 3px rgba(15,23,42,0.06)" : "none"}}>
              <FeatureTile id={f.id} size={mobile ? 34 : 40}/>
              <span style={{fontFamily:BRAND.headFont,fontSize:mobile ? 13.5 : 15.5,fontWeight:800,color:c.text1,lineHeight:1.2}}>{f.title}</span>
              <span style={{fontSize:mobile ? 11.5 : 13,color:c.text2,lineHeight:1.4,fontWeight:500}}>{f.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LandingWhy(props){
  var c = useTheme().c;
  var mobile = !!props.mobile;
  return (
    <div>
      <LandingTitle text={props.title} mobile={mobile}/>
      <div style={{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:mobile ? 8 : 10}}>
        {props.items.map(function(w, i){
          return (
            <span key={i} style={{display:"inline-flex",alignItems:"center",gap:7,background:c.card,border:"1px solid " + c.border,borderRadius:999,padding:mobile ? "7px 12px" : "8px 14px",fontSize:mobile ? 12 : 13.5,fontWeight:700,color:c.text1}}>
              <FeatureGlyph id="check" size={mobile ? 16 : 18}/>{w}
            </span>
          );
        })}
      </div>
    </div>
  );
}
