import { BRAND } from "../../brand/brandMark.js";

// BreakoutPro - home/homeIcons.jsx
// Dec 25 (his ask): every Home icon in the ONE logo blue (#2563EB), line style, 24 px grid.
// Rules: no backtick, no triple-equals, ASCII only.

export var ICON_BLUE = BRAND.logoBlue;

function Svg(props){
  return <svg width={props.size || 20} height={props.size || 20} viewBox="0 0 24 24" fill="none" stroke={props.color || ICON_BLUE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{flexShrink:0,display:"block"}}>{props.children}</svg>;
}
export function IconScanner(p){ return <Svg {...p}><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><polyline points="7.5 13 10 10.5 12 12.5 14.5 9"/></Svg>; }
export function IconOptions(p){ return <Svg {...p}><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></Svg>; }
export function IconAlerts(p){ return <Svg {...p}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></Svg>; }
export function IconDeals(p){ return <Svg {...p}><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="2" y1="13" x2="22" y2="13"/></Svg>; }
export function IconRange(p){ return <Svg {...p}><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="18" x2="20" y2="18"/><polyline points="5 14 9 10 13 13 19 8"/></Svg>; }
export function IconMood(p){ return <Svg {...p}><path d="M4 16a8 8 0 0 1 16 0"/><line x1="12" y1="16" x2="15.5" y2="10.5"/></Svg>; }
export function IconBreakout(p){ return <Svg {...p}><polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/></Svg>; }
export function IconClock(p){ return <Svg {...p}><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></Svg>; }
export function IconResults(p){ return <Svg {...p}><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="12" y2="16"/></Svg>; }
export function IconWhy(p){ return <Svg {...p}><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><line x1="12" y1="17" x2="12" y2="17.01"/></Svg>; }
export function IconLink(p){ return <Svg {...p}><path d="M14 4h6v6"/><line x1="10" y1="14" x2="20" y2="4"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></Svg>; }
