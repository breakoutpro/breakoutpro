import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - TabBar.jsx (mobile bottom navigation)
// Dec 18 concept: exactly 5 tabs: Home | Markets | Scanner | Options |
// Portfolio. Scalper, Learn, Academy, Settings and the rest of the tools sit
// in the side menu (the menu button at the top left). Props contract is
// unchanged: { tab, setTab }.
// "match" lists the other tab ids that keep a tab highlighted, so e.g. the
// OI Chain page still highlights "Options".
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

var TABS = [
  {id:"home",    label:"Home",    match:["home"]},
  {id:"markets", label:"Markets", match:["markets","indices","heatmap","sector","rotation","globalmarketspro","global"]},
  {id:"scan",    label:"Scanner", match:["scan","scanner","breakoutscan","signals"]},
  {id:"optionsintelpro", label:"Options", match:["optionsintelpro","oi","optsellhub"]},
  {id:"portfolio", label:"Portfolio", match:["portfolio","journal","paper","watchlist","prodesk"]}
];

function Icon(p){
  var c = p.color;
  var common = {width:21,height:21,viewBox:"0 0 24 24",fill:"none",stroke:c,strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};
  if(p.id=="home") return (
    <svg {...common} fill={p.active ? c : "none"}><path d="M3 11l9-8 9 8"/><path d="M5 10v11h5v-6h4v6h5V10" fill={p.active ? c : "none"}/></svg>
  );
  if(p.id=="markets") return (
    <svg {...common}><rect x="3.5" y="12" width="3.5" height="8" rx="1.2"/><rect x="10.25" y="5" width="3.5" height="15" rx="1.2"/><rect x="17" y="9" width="3.5" height="11" rx="1.2"/></svg>
  );
  if(p.id=="scan") return (
    <svg {...common}><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.2" y2="16.2"/></svg>
  );
  if(p.id=="optionsintelpro") return (
    <svg {...common}><path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z"/><circle cx="12" cy="11.5" r="3"/></svg>
  );
  return (
    <svg {...common}><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3 12.5h18"/></svg>
  );
}

export default function TabBar(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var BLUE = theme.c.blue, T2 = theme.c.text2;
  var BG = theme.c.bg, BD = theme.c.border;
  var tab = props.tab || "home";
  var setTab = props.setTab || function(){};

  return (
    <div data-testid="bottom-nav" style={{position:"fixed",bottom:0,left:0,right:0,background:BG,borderTop:"1px solid "+BD,display:"flex",alignItems:"stretch",zIndex:100,paddingBottom:"env(safe-area-inset-bottom)",boxSizing:"border-box",boxShadow:"0 -6px 18px rgba(0,0,0,0.18)"}}>
      {TABS.map(function(t){
        var act = t.match.indexOf(tab)>=0;
        var col = act ? BLUE : T2;
        return (
          <button key={t.id} onClick={function(){setTab(t.id);}} aria-label={t.label} aria-current={act ? "page" : undefined} style={{flex:1,background:"none",border:"none",padding:"9px 2px 7px",display:"flex",flexDirection:"column",alignItems:"center",gap:4,cursor:"pointer",fontFamily:"inherit",minWidth:0}}>
            <Icon id={t.id} color={col} active={act}/>
            <span style={{fontSize:11,fontWeight:act?800:500,color:col,whiteSpace:"nowrap"}}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
