// BreakoutPro - src/brand/FeatureIcons.jsx
// Line icons for the Dec 18 concept look (landing page feature list, the
// "Everything a trader needs" row and the splash). All in his logo blue.
// FeatureTile draws the coloured rounded tile with a white icon.
// FeatureGlyph draws just the icon in its colour (for the icon row).
// Rules: no backtick, no triple-equals, ASCII only.
import { BRAND } from "./brandMark";

// Dec 24 (his ask): every feature icon uses his logo blue (BRAND.logoBlue),
// the same blue as the B logo. Keys stay so callers keep working.
var LOGO_BLUE = BRAND.logoBlue;
export var FEATURE_COLORS = {
  scanners:LOGO_BLUE, options:LOGO_BLUE, ai:LOGO_BLUE, paper:LOGO_BLUE,
  journal:LOGO_BLUE, alerts:LOGO_BLUE, tools:LOGO_BLUE,
  live:LOGO_BLUE, charts:LOGO_BLUE, chain:LOGO_BLUE, fiidii:LOGO_BLUE,
  heatmap:LOGO_BLUE, calendar:LOGO_BLUE, news:LOGO_BLUE,
  scalper:LOGO_BLUE, guardian:LOGO_BLUE,
  realtime:LOGO_BLUE, advanced:LOGO_BLUE, analytics:LOGO_BLUE, learn:LOGO_BLUE, check:LOGO_BLUE
};

function paths(id){
  switch(id){
    case "scanners": return <g><rect x="4" y="13" width="3.5" height="7" rx="0.8"/><rect x="10.2" y="9" width="3.5" height="11" rx="0.8"/><rect x="16.5" y="5" width="3.5" height="15" rx="0.8"/><path d="M4 9l5-4 4 3 7-5"/></g>;
    case "options": return <g><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></g>;
    case "ai": return <g><rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/><path d="M8.6 15l1.6-6h0.6l1.6 6M9.2 13h2.6M15 9v6"/></g>;
    case "paper": return <g><path d="M3 11l18-7-7 18-2.6-7.8z"/><path d="M11.4 14.2L21 4"/></g>;
    case "journal": return <g><path d="M3 5c3-1.4 6-1.4 9 0.6V20c-3-2-6-2-9-0.6z"/><path d="M21 5c-3-1.4-6-1.4-9 0.6V20c3-2 6-2 9-0.6z"/></g>;
    case "alerts": return <g><path d="M18 9A6 6 0 0 0 6 9c0 7-3 8.5-3 8.5h18S18 16 18 9"/><path d="M13.7 20.5a2 2 0 0 1-3.4 0"/></g>;
    case "tools": return <g><path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-3 3-6.5-6.5"/><path d="M4 20l6.5-6.5"/><path d="M3 4l4 1 9 9-2 2-9-9z"/></g>;
    case "live": return <g><path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M6 12.6a9 9 0 0 1 12 0"/><path d="M9.4 16a4 4 0 0 1 5.2 0"/><circle cx="12" cy="19.2" r="1" /></g>;
    case "charts": return <g><path d="M4 20V10M10 20V6M16 20v-8M21 20V4"/><path d="M3 14l6-5 5 3 7-7"/></g>;
    case "chain": return <g><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></g>;
    case "fiidii": return <g><circle cx="8" cy="7.5" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M2.5 19c0.6-3.6 2.8-5.5 5.5-5.5s4.9 1.9 5.5 5.5"/><path d="M14 14.2c0.9-0.6 1.9-0.9 3-0.9 2.3 0 4 1.6 4.5 4.8"/></g>;
    case "heatmap": return <g><rect x="3" y="3" width="5" height="5" rx="1"/><rect x="9.5" y="3" width="5" height="5" rx="1"/><rect x="16" y="3" width="5" height="5" rx="1"/><rect x="3" y="9.5" width="5" height="5" rx="1"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><rect x="16" y="9.5" width="5" height="5" rx="1"/><rect x="3" y="16" width="5" height="5" rx="1"/><rect x="9.5" y="16" width="5" height="5" rx="1"/><rect x="16" y="16" width="5" height="5" rx="1"/></g>;
    case "calendar": return <g><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h2M14 14h2M8 17.5h2M14 17.5h2"/></g>;
    case "news": return <g><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h6v5H7zM15.5 8.5H17M15.5 12H17M7 16.5h10"/></g>;
    case "realtime": return <g><path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="M12 13l4-4"/><circle cx="12" cy="13" r="1.2"/></g>;
    case "advanced": return <g><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/></g>;
    case "analytics": return <g><path d="M9.5 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V6a3 3 0 0 0-3-2z"/><path d="M14.5 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/></g>;
    case "learn": return <g><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c2 2 10 2 12 0v-5"/></g>;
    case "scalper": return <g><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></g>;
    case "guardian": return <g><path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></g>;
    case "check": return <g><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></g>;
    default: return <g><circle cx="12" cy="12" r="8"/></g>;
  }
}

export function FeatureGlyph(props){
  var col = props.color || FEATURE_COLORS[props.id] || LOGO_BLUE;
  var s = props.size || 24;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke={col} strokeWidth={props.stroke || 1.8} strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,display:"block"}}>
      {paths(props.id)}
    </svg>
  );
}

export function FeatureTile(props){
  var col = FEATURE_COLORS[props.id] || LOGO_BLUE;
  var s = props.size || 44;
  return (
    <span aria-hidden="true" style={{width:s,height:s,borderRadius:Math.round(s * 0.24),flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",
      background:"linear-gradient(160deg, " + col + " 0%, " + col + "CC 100%)",boxShadow:"inset 0 1px 0 rgba(255,255,255,0.25)"}}>
      <FeatureGlyph id={props.id} color="#FFFFFF" size={Math.round(s * 0.56)} stroke={2}/>
    </span>
  );
}
