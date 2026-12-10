import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - TabBar.jsx (mobile bottom navigation)
// Exactly 5 tabs: Home | Scalper | Scanner | Options | More.
// Scalper is the highlighted centre-action tab (opens ScalperMode, tab id
// "scalper"). Props contract is unchanged: { tab, setTab }.
// "match" lists the other tab ids that should keep a tab highlighted, so
// e.g. the OI Chain page still highlights "Options" and Learn/Academy/
// Settings/Referral still highlight "More".
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

var TABS = [
  {id:"home",    label:"Home",    match:["home"]},
  {id:"scalper", label:"Scalper", match:["scalper"], action:true},
  {id:"scan",    label:"Scanner", match:["scan","scanner","breakoutscan"]},
  {id:"optionsintelpro", label:"Options", match:["optionsintelpro","oi"]},
  {id:"more",    label:"More",    match:["more","learn","academy","settings","referral","profile","sub"]}
];

function Icon(p){
  var c = p.color;
  var common = {width:20,height:20,viewBox:"0 0 24 24",fill:"none",stroke:c,strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};
  if(p.id=="home") return (
    <svg {...common}><path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>
  );
  if(p.id=="scalper") return (
    <svg {...common} fill={c} stroke={c}><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg>
  );
  if(p.id=="scan") return (
    <svg {...common}><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/><path d="M8 12l2-2 2 1.5 2-3"/></svg>
  );
  if(p.id=="optionsintelpro") return (
    <svg {...common}><rect x="4" y="12" width="3.5" height="8"/><rect x="10.25" y="6" width="3.5" height="14"/><rect x="16.5" y="9" width="3.5" height="11"/></svg>
  );
  return (
    <svg {...common}><circle cx="5" cy="12" r="1.4" fill={c}/><circle cx="12" cy="12" r="1.4" fill={c}/><circle cx="19" cy="12" r="1.4" fill={c}/></svg>
  );
}

export default function TabBar(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var BLUE = theme.c.blue, T2 = theme.c.text2;
  var BG = theme.c.bg, BD = theme.c.border;
  var tab = props.tab || "home";
  var setTab = props.setTab || function(){};

  return (
    <div style={{position:"fixed",bottom:0,left:0,right:0,background:BG,borderTop:"1px solid "+BD,display:"flex",alignItems:"stretch",zIndex:100,paddingBottom:"env(safe-area-inset-bottom)",boxSizing:"border-box"}}>
      {TABS.map(function(t){
        var act = t.match.indexOf(tab)>=0;
        if(t.action){
          return (
            <button key={t.id} onClick={function(){setTab(t.id);}} aria-label="Scalper terminal" style={{flex:1,background:"none",border:"none",padding:"0 2px 6px",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-end",gap:3,cursor:"pointer",fontFamily:"inherit",minWidth:0}}>
              <span style={{width:44,height:34,marginTop:-12,borderRadius:12,background:BLUE,border:"2px solid "+BG,boxShadow:act?"0 0 0 2px "+BLUE:"none",display:"flex",alignItems:"center",justifyContent:"center"}}>
                <Icon id={t.id} color="#FFFFFF"/>
              </span>
              <span style={{fontSize:11,fontWeight:800,color:BLUE,whiteSpace:"nowrap"}}>Scalper &#9889;</span>
            </button>
          );
        }
        var col = act ? BLUE : T2;
        return (
          <button key={t.id} onClick={function(){setTab(t.id);}} aria-label={t.label} style={{flex:1,background:"none",border:"none",padding:"8px 2px 6px",display:"flex",flexDirection:"column",alignItems:"center",gap:3,cursor:"pointer",fontFamily:"inherit",minWidth:0}}>
            <Icon id={t.id} color={col}/>
            <span style={{fontSize:11,fontWeight:act?800:500,color:act?BLUE:T2,whiteSpace:"nowrap"}}>{t.label}</span>
            <span style={{width:16,height:2,borderRadius:2,background:act?BLUE:"transparent"}}></span>
          </button>
        );
      })}
    </div>
  );
}
