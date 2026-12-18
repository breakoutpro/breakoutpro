import { useTheme } from "../theme/ThemeProvider";
import { brandMarkSvg } from "../brand/brandMark";

// BreakoutPro - components/BrandLogo.jsx
// The ONE brand mark used in every header (desktop GlobalHeader, mobile Home
// header, TopBar) and on the daily market banner: a flat version of the phone
// app icon (dark tile, candles climbing red to green, green breakout arrow),
// drawn from src/brand/brandMark.js, next to the "BreakoutPro" wordmark.
// props: size (icon px, default 26), onClick, compact (icon only)
// Rules: no backtick, no triple-equals, ASCII only.

export function BrandMark(props){
  var s = props.size || 26;
  // Same SVG string the server posters and the daily banner draw, so the
  // header logo and the shared banner logo are always identical.
  return (
    <span aria-hidden="true" data-testid="brand-mark" style={{width:s,height:s,flexShrink:0,display:"block",lineHeight:0}}
      dangerouslySetInnerHTML={{__html:brandMarkSvg(s)}}/>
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
