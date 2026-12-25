import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - DisclaimerTicker.jsx
// The one disclaimer line at the bottom of every page (mounted once at the shell level, not per
// screen). Dec 24 (his ask): no big box, just one short footer line, his exact words:
//   "For education only. Not SEBI-registered investment advice."
// One line, never wraps. A tap opens the full disclaimer (More > Disclaimer, screens/DisclaimerScreen.jsx).
// props: onOpen, text (Home passes HOME_FOOTER_LINE)
// Rules: no backtick, no triple-equals, ASCII.

export var FOOTER_LINE = "For education only. Not SEBI-registered investment advice.";
// Dec 25 (his ask): Home's one line at the bottom.
export var HOME_FOOTER_LINE = "Real data. Nothing invented. No fake tips.";

export default function DisclaimerTicker(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var c = theme.c;
  var tap = props.onOpen || null;
  return (
    <div data-testid="disclaimer-wrap" role="note" onClick={tap || undefined} title={tap ? "Open the full disclaimer" : undefined}
      style={{background:c.bg,borderTop:"1px solid "+c.border,padding:"4px 12px",boxSizing:"border-box",flexShrink:0,textAlign:"center",fontSize:10.5,lineHeight:1.4,color:c.text3,
        whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",cursor:tap ? "pointer" : "default"}}>{props.text || FOOTER_LINE}</div>
  );
}
