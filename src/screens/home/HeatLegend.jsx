import { useTheme } from "../../theme/ThemeProvider";
import { heatColor, LEGEND } from "./heatColor";

// BreakoutPro - home/HeatLegend.jsx
// Small colour legend for the Home heatmaps (deep red ... bright green).
// Rules: no backtick, no triple-equals, ASCII only.

export default function HeatLegend(){
  var c = useTheme().c;
  return (
    <div style={{display:"flex",alignItems:"center",gap:2}} aria-hidden="true">
      {LEGEND.map(function(s){
        var h = heatColor(s.v, c.scheme);
        return <span key={s.label} title={s.label} style={{width:14,height:6,borderRadius:2,background:h.bg}}></span>;
      })}
    </div>
  );
}

// Shared card frame for the Home heatmap / movers panels.
// props: title, right (node), foot (node), children, pad
export function HeatCard(props){
  var c = useTheme().c;
  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:10,padding:props.pad != null ? props.pad : 10,minWidth:0,boxSizing:"border-box",display:"flex",flexDirection:"column",gap:8}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,minWidth:0}}>
        <div style={{fontSize:13,fontWeight:800,color:c.text1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{props.title}</div>
        {props.right || null}
      </div>
      {props.children}
      {props.foot ? <div style={{fontSize:9.5,color:c.text3,lineHeight:1.4}}>{props.foot}</div> : null}
    </div>
  );
}

// Honest empty / loading / error box inside a heatmap card.
export function HeatState(props){
  var c = useTheme().c;
  return (
    <div style={{minHeight:props.h || 120,display:"flex",alignItems:"center",justifyContent:"center",textAlign:"center",background:c.card2,border:"1px dashed "+c.border,borderRadius:8,padding:12,fontSize:11.5,color:c.text2,lineHeight:1.5}}>
      {props.text}
    </div>
  );
}
