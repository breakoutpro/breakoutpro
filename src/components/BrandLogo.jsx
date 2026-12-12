import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - components/BrandLogo.jsx
// The ONE brand mark used in every header (desktop GlobalHeader, mobile Home
// header, TopBar): a geometric breakout-chart icon (rising candles breaking
// through a dashed resistance line, with an up arrow) next to the
// "BreakoutPro" wordmark. Pure inline SVG + text, theme aware.
// props: size (icon px, default 26), onClick, compact (icon only)
// Rules: no backtick, no triple-equals, ASCII only.

export function BrandMark(props){
  var c = useTheme().c;
  var s = props.size || 26;
  var BLUE = c.blue, UP = c.up;
  return (
    <svg width={s} height={s} viewBox="0 0 32 32" aria-hidden="true" focusable="false" style={{flexShrink:0,display:"block"}}>
      <rect x="0.5" y="0.5" width="31" height="31" rx="8" fill={BLUE} opacity="0.14" stroke={BLUE} strokeOpacity="0.55"/>
      <line x1="5" y1="13" x2="27" y2="13" stroke={c.text3} strokeWidth="1.2" strokeDasharray="2 2"/>
      <rect x="7" y="17" width="3.4" height="8" rx="0.8" fill={c.text3}/>
      <line x1="8.7" y1="15.5" x2="8.7" y2="26.5" stroke={c.text3} strokeWidth="1"/>
      <rect x="13" y="15" width="3.4" height="9" rx="0.8" fill={BLUE}/>
      <line x1="14.7" y1="13.5" x2="14.7" y2="25.5" stroke={BLUE} strokeWidth="1"/>
      <rect x="19" y="9" width="3.4" height="12" rx="0.8" fill={UP}/>
      <line x1="20.7" y1="7.5" x2="20.7" y2="22.5" stroke={UP} strokeWidth="1"/>
      <path d="M22.5 8.5 L27 4 M27 4 L23.4 4 M27 4 L27 7.6" stroke={UP} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    </svg>
  );
}

export default function BrandLogo(props){
  var c = useTheme().c;
  var s = props.size || 26;
  var fs = props.fontSize || Math.round(s * 0.68);
  return (
    <div onClick={props.onClick} role={props.onClick ? "button" : undefined} aria-label="BreakoutPro home"
      style={{display:"flex",alignItems:"center",gap:Math.round(s * 0.3),cursor:props.onClick ? "pointer" : "default",flexShrink:0,userSelect:"none"}}>
      <BrandMark size={s}/>
      {props.compact ? null : (
        <span style={{fontSize:fs,fontWeight:900,letterSpacing:-0.6,lineHeight:1,whiteSpace:"nowrap",fontFamily:"'Inter',Arial,sans-serif"}}>
          <span style={{color:c.text1}}>Breakout</span><span style={{color:c.blue}}>Pro</span>
        </span>
      )}
    </div>
  );
}
