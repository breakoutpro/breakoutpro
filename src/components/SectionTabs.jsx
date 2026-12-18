import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - components/SectionTabs.jsx
// The top tab row from the Dec 18 concept: Overview | Indices | FII/DII |
// Options | News. Shown after login under the header on Home and on the four
// screens it opens, so a trader can jump between them in one tap. Each tab
// opens an existing screen (no new data): Overview = Home, Indices = the
// Markets indices view, FII/DII = FII / DII activity, Options = Options
// Intelligence Pro, News = market news.
// props: tab (current app tab id), setTab, flush (no side padding)
// Rules: no backtick, no triple-equals, ASCII only.

export var SECTION_TABS = [
  { id:"home", label:"Overview", match:["home"] },
  { id:"indices", label:"Indices", match:["indices"] },
  { id:"fiidii", label:"FII/DII", match:["fiidii", "fiidiipro"] },
  { id:"optionsintelpro", label:"Options", match:["optionsintelpro", "oi"] },
  { id:"news", label:"News", match:["news"] }
];

// True when the current tab is one of the five (the row shows there).
export function isSectionTab(tab){
  for(var i = 0; i < SECTION_TABS.length; i++){
    if(SECTION_TABS[i].match.indexOf(tab) >= 0) return true;
  }
  return false;
}

export default function SectionTabs(props){
  var c = useTheme().c;
  var tab = props.tab || "home";
  var setTab = props.setTab || function(){};
  return (
    <div data-testid="section-tabs" role="tablist" aria-label="Sections"
      style={{display:"flex",alignItems:"stretch",gap:props.flush ? 18 : 4,overflowX:"auto",scrollbarWidth:"none",borderBottom:"1px solid " + c.border,background:c.bg,padding:props.flush ? 0 : "0 10px",boxSizing:"border-box",flexShrink:0}}>
      {SECTION_TABS.map(function(t){
        var act = t.match.indexOf(tab) >= 0;
        return (
          <button key={t.id} type="button" role="tab" aria-selected={act} onClick={function(){ if(!act) setTab(t.id); }}
            style={{flex:props.flush ? "0 0 auto" : "1 0 auto",background:"none",border:"none",borderBottom:"2px solid " + (act ? c.blue : "transparent"),marginBottom:-1,
              padding:"10px 6px 9px",cursor:act ? "default" : "pointer",fontFamily:"inherit",fontSize:13.5,fontWeight:act ? 800 : 600,color:act ? c.blue : c.text2,whiteSpace:"nowrap"}}>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
