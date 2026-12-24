import { useTheme } from "../../theme/ThemeProvider";

// BreakoutPro - home/HomeQuickLinks.jsx
// Dec 24 (his ask): Options, FII/DII and News left the top tab row; Home opens each in one tap from
// this one slim row (no card boxes: three cells split by thin lines). The same places are in More.
// props: setTab, wide
// Rules: no backtick, no triple-equals, ASCII only.

export var QUICK_LINKS = [
  { id:"optionsintelpro", label:"Options", sub:"OI, Payoff, Max Pain" },
  { id:"fiidii", label:"FII / DII", sub:"Daily cash flows" },
  { id:"news", label:"News", sub:"Your stocks first" }
];

export default function HomeQuickLinks(props){
  var c = useTheme().c;
  var go = props.setTab || function(){};
  return (
    <nav data-testid="home-quick-links" aria-label="Options, FII/DII and News" style={{display:"flex",borderBottom:"1px solid " + c.border,margin:props.wide ? "0 20px" : 0}}>
      {QUICK_LINKS.map(function(q, i){
        return (
          <button key={q.id} type="button" data-testid={"home-link-" + q.id} onClick={function(){ go(q.id); }}
            style={{flex:1,minWidth:0,textAlign:"left",background:"none",border:"none",borderLeft:i ? "1px solid " + c.border2 : "none",padding:"10px 14px",cursor:"pointer",fontFamily:"inherit"}}>
            <span style={{display:"block",fontSize:14,fontWeight:800,color:c.text1,whiteSpace:"nowrap"}}>{q.label} <span aria-hidden="true" style={{color:c.text3}}>&#8250;</span></span>
            <span style={{display:"block",fontSize:11.5,color:c.text3,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{q.sub}</span>
          </button>
        );
      })}
    </nav>
  );
}
