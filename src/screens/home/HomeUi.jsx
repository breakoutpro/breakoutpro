import { useTheme } from "../../theme/ThemeProvider";

// BreakoutPro - home/HomeUi.jsx
// Small shared pieces for Home (Mobile and the Tablet/Laptop/Desktop Pro
// terminal) so both layouts look and behave the same.
// Rules: no backtick, no triple-equals, ASCII only, inline styles.

export var SENT_YELLOW = "#EAB308"; // Sideways / Neutral / Mixed only

export function num(v, d){
  if(v==null) return "--";
  var n = Number(v);
  if(!isFinite(n)) return "--";
  return n.toLocaleString("en-IN",{minimumFractionDigits:d,maximumFractionDigits:d});
}

export function pct(v){
  if(v==null) return null;
  var n = Number(v);
  return isFinite(n) ? n : null;
}

export var TNUM = {fontVariantNumeric:"tabular-nums"};

// props: title, right (node), children, radius (default 8), mb (margin-bottom)
export function Section(p){
  var c = useTheme().c;
  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:p.radius||8,padding:"8px 10px",marginBottom:p.mb==null?8:p.mb,boxSizing:"border-box",width:"100%",minWidth:0}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6,gap:8}}>
        <span style={{fontSize:12,fontWeight:800,color:c.text1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.title}</span>
        {p.right ? <span style={{flexShrink:0}}>{p.right}</span> : null}
      </div>
      {p.children}
    </div>
  );
}

export function Chip(p){
  return <span style={{fontSize:9,fontWeight:800,color:p.color,border:"1px solid "+p.color,borderRadius:4,padding:"1px 5px",whiteSpace:"nowrap"}}>{p.text}</span>;
}
