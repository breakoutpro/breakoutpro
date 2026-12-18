import { useTheme } from "../../theme/ThemeProvider";
import { FeatureTile, FeatureGlyph, FEATURE_COLORS } from "../../brand/FeatureIcons";
import { accentParts } from "./homeLandingLang";

// BreakoutPro - home/HomeLandingSections.jsx
// The lower part of the pre-login landing page (Dec 18 concept):
//   LandingNoise    "No tips. No noise. Just powerful data & tools." bar
//   LandingFeatures "Powerful features for traders": 7 rows, one per real
//                   feature group in the app (nothing listed that the app
//                   does not have)
//   LandingNeeds    "Everything a trader needs": 7 icon keys
//   LandingWhy      "Why traders choose Breakout Pro?" checklist
//   LandingStart    "Free to start" call to action (opens login)
// Wording is data-only (not SEBI registered): no buy / sell, signal, tip,
// prediction, profit or guaranteed words, no app store badges, no community
// or webinar claims. Every key opens the login modal (Pro tools need login).
// Rules: no backtick, no triple-equals, ASCII only.

// Feature names and descriptions stay English in every language.
export var LANDING_FEATURES = [
  { id:"scanners", title:"Smart Scanners", text:"Breakout, below support, RSI, MACD, volume spike, gap, ORB and Supertrend scans across NIFTY 50" },
  { id:"options", title:"Options Intelligence Pro", text:"Max pain, PCR, IV, call and put OI walls, gamma levels and OI analysis" },
  { id:"ai", title:"AI Powered Features", text:"AI market briefing, AI chat, AI Mentor and AI Market Guardian that explain the data" },
  { id:"paper", title:"Paper Trading", text:"Virtual trading on live market prices. Track your P&L and practice every day" },
  { id:"journal", title:"Trading Journal", text:"Record every trade and review your win rate, P&L and mistakes" },
  { id:"alerts", title:"Smart Alerts", text:"Price, candle pattern and volume alerts with voice in Telugu, Hindi and English" },
  { id:"tools", title:"Tools Hub", text:"Risk and position size calculators, option chain, CPR and pivot levels, FII / DII data and heatmaps" }
];

export var LANDING_NEEDS = [
  { id:"live", label:"Live Market Data" },
  { id:"charts", label:"Advanced Charts" },
  { id:"chain", label:"Option Chain Analysis" },
  { id:"fiidii", label:"FII / DII Flow" },
  { id:"heatmap", label:"Market Heatmap" },
  { id:"calendar", label:"Economic Calendar" },
  { id:"news", label:"News & Updates" }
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

function Title(props){
  var c = useTheme().c;
  return (
    <div style={{fontSize:props.mobile ? 16 : 19,fontWeight:900,letterSpacing:0.4,textTransform:"uppercase",color:c.text1,lineHeight:1.2,textAlign:props.center ? "center" : "left"}}>
      <Accent text={props.text} color={c.blue}/>
    </div>
  );
}

function panel(c){
  return { background:c.card, border:"1px solid " + c.border, borderRadius:12, boxSizing:"border-box", minWidth:0 };
}

export function LandingNoise(props){
  var c = useTheme().c;
  return (
    <div data-testid="landing-noise" style={{border:"1px solid " + c.blue,borderRadius:10,padding:props.mobile ? "11px 12px" : "13px 18px",textAlign:"center",
      fontSize:props.mobile ? 13 : 16,fontWeight:900,letterSpacing:0.4,textTransform:"uppercase",color:c.text1,background:c.blueSoft,lineHeight:1.35}}>
      <Accent text={props.tx.noise} color={c.gold}/>
    </div>
  );
}

export function LandingFeatures(props){
  var c = useTheme().c;
  var mobile = props.mobile;
  return (
    <section data-testid="landing-feature-list" style={{...panel(c),padding:mobile ? "12px 10px" : "16px 16px 10px",display:"flex",flexDirection:"column",gap:8}}>
      <Title text={props.tx.feat} mobile={mobile}/>
      {LANDING_FEATURES.map(function(f){
        return (
          <button key={f.id} type="button" data-testid="landing-feature-row" onClick={props.onLogin}
            style={{display:"flex",alignItems:"center",gap:12,padding:mobile ? "10px 8px" : "11px 12px",background:c.card2,border:"1px solid " + c.border,borderRadius:10,cursor:"pointer",fontFamily:"inherit",textAlign:"left",width:"100%",boxSizing:"border-box"}}>
            <FeatureTile id={f.id} size={mobile ? 40 : 46}/>
            <span style={{display:"flex",flexDirection:"column",gap:3,minWidth:0}}>
              <span style={{fontSize:mobile ? 14 : 15,fontWeight:900,letterSpacing:0.3,textTransform:"uppercase",color:FEATURE_COLORS[f.id]}}>{f.title}</span>
              <span style={{fontSize:mobile ? 12.5 : 13,lineHeight:1.4,color:c.text2}}>{f.text}</span>
            </span>
          </button>
        );
      })}
    </section>
  );
}

export function LandingNeeds(props){
  var c = useTheme().c;
  var mobile = props.mobile;
  return (
    <section data-testid="landing-needs" style={{...panel(c),padding:mobile ? "12px 8px" : "16px 16px",display:"flex",flexDirection:"column",gap:12}}>
      <Title text={props.tx.needs} mobile={mobile} center={true}/>
      <div style={{display:"grid",gridTemplateColumns:mobile ? "repeat(4, minmax(0, 1fr))" : "repeat(7, minmax(0, 1fr))",rowGap:12}}>
        {LANDING_NEEDS.map(function(n, i){
          return (
            <button key={n.id} type="button" onClick={props.onLogin}
              style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6,padding:"4px 4px",background:"none",border:"none",
                borderLeft:!mobile && i > 0 ? "1px solid " + c.border : "none",cursor:"pointer",fontFamily:"inherit",minWidth:0}}>
              <FeatureGlyph id={n.id} size={mobile ? 26 : 30}/>
              <span style={{fontSize:mobile ? 11 : 12.5,fontWeight:600,color:c.text1,lineHeight:1.25,textAlign:"center"}}>{n.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function LandingWhy(props){
  var c = useTheme().c;
  var tx = props.tx;
  return (
    <section data-testid="landing-why" style={{...panel(c),border:"1px solid " + c.blue + "66",padding:props.mobile ? "12px 12px" : "16px 18px",display:"flex",flexDirection:"column",gap:10}}>
      <div style={{fontSize:props.mobile ? 15 : 17,fontWeight:900,letterSpacing:0.3,textTransform:"uppercase",color:c.blue,lineHeight:1.25}}>
        <Accent text={tx.why} color={c.blue}/>
      </div>
      {[tx.w1, tx.w2, tx.w3, tx.w4, tx.w5].map(function(w){
        return (
          <div key={w} style={{display:"flex",alignItems:"center",gap:10}}>
            <FeatureGlyph id="check" size={18} color={c.up}/>
            <span style={{fontSize:props.mobile ? 13.5 : 14.5,color:c.text1}}>{w}</span>
          </div>
        );
      })}
    </section>
  );
}

export function LandingStart(props){
  var c = useTheme().c;
  var tx = props.tx;
  return (
    <section data-testid="landing-start" style={{...panel(c),padding:props.mobile ? "14px 12px" : "18px 18px",display:"flex",flexDirection:"column",alignItems:"center",gap:12,textAlign:"center"}}>
      <div style={{fontSize:props.mobile ? 15 : 17,fontWeight:900,letterSpacing:0.3,textTransform:"uppercase",color:c.text1,lineHeight:1.2}}>
        {accentParts(tx.start).map(function(p, i){
          return p.hl
            ? <span key={i} style={{display:"block",fontSize:props.mobile ? 32 : 40,color:c.blue,letterSpacing:-0.5,marginTop:4}}>{p.t}</span>
            : <span key={i}>{p.t}</span>;
        })}
      </div>
      <button type="button" data-testid="landing-free" onClick={props.onLogin}
        style={{width:"100%",maxWidth:320,background:"linear-gradient(180deg, #3B8BFF 0%, #1D5BFF 100%)",color:"#FFFFFF",border:"none",borderRadius:12,padding:"12px 16px",cursor:"pointer",fontFamily:"inherit",boxShadow:"0 6px 18px rgba(29,91,255,0.35)"}}>
        <span style={{display:"block",fontSize:props.mobile ? 20 : 24,fontWeight:900,letterSpacing:0.4,textTransform:"uppercase"}}>{tx.free}</span>
        <span style={{display:"block",fontSize:12,fontWeight:700,letterSpacing:0.6,textTransform:"uppercase",opacity:0.9,marginTop:2}}>{tx.freeSub}</span>
      </button>
    </section>
  );
}
