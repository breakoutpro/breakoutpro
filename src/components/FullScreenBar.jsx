import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - components/FullScreenBar.jsx
// Dec 23 (his ask): full-screen views (Range Intelligence, Scalper Mode, Options tools, Admin
// Share) hide the logo bar, ticker bar and main tabs. This slim 44px sticky bar is all that stays
// on top: a fast Back button and the stock / feature title, so the rest of the screen is the
// feature itself, on phone and laptop.
// props: title, sub (optional small text after the title), onBack, right (optional node)
// Rules: no backtick, no triple-equals, ASCII only.

export var FULL_BAR_H = 44;

export default function FullScreenBar(props){
  var c = useTheme().c;
  return (
    <div data-testid="fullscreen-bar" style={{ position:"sticky", top:0, zIndex:40, height:FULL_BAR_H, flexShrink:0, display:"flex", alignItems:"center", gap:4,
      background:c.bg, borderBottom:"1px solid " + c.border, boxSizing:"border-box", padding:"0 6px 0 2px", width:"100%" }}>
      <button type="button" onClick={props.onBack} aria-label="Back"
        style={{ height:40, minWidth:40, display:"inline-flex", alignItems:"center", gap:4, background:"none", border:"none", color:c.text1, cursor:"pointer",
          padding:"0 8px 0 6px", fontFamily:"inherit", fontSize:13, fontWeight:800, flexShrink:0 }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12 L5 12"/><path d="M12 19 L5 12 L12 5"/></svg>
        <span>Back</span>
      </button>
      <div style={{ flex:1, minWidth:0, display:"flex", alignItems:"baseline", gap:8, overflow:"hidden" }}>
        <span style={{ fontSize:15, fontWeight:900, color:c.text1, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{props.title}</span>
        {props.sub ? <span style={{ fontSize:11, fontWeight:700, color:c.text3, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{props.sub}</span> : null}
      </div>
      {props.right ? <div style={{ display:"flex", alignItems:"center", gap:6, flexShrink:0 }}>{props.right}</div> : null}
    </div>
  );
}
