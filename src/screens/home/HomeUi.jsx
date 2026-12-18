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
  return <span style={{fontSize:11,fontWeight:800,color:p.color,border:"1px solid "+p.color,borderRadius:4,padding:"1px 5px",whiteSpace:"nowrap"}}>{p.text}</span>;
}

// Terminal look shared by every Home panel (Dec 17 redesign): an amber
// function code on each panel header, square-ish corners and dense rows.
// Dec 18: words and numbers use the same app font and size (no separate
// monospace face); numbers only switch on tabular figures so columns of
// prices still line up.
export var MONO = "inherit";
export var NUMF = {fontFamily:"inherit",fontVariantNumeric:"tabular-nums"};
// Neutral yellow that stays readable on the white Light theme.
export function flatYellow(c){ return c && c.scheme == "light" ? "#A16207" : "#EAB308"; }
export function amber(c){ return c && c.scheme == "light" ? "#B45309" : "#F5A623"; }

// Small amber code tag, e.g. RDR, OPT, BOT.
export function FnTag(p){
  var c = useTheme().c;
  var col = amber(c);
  return <span style={{fontFamily:MONO,fontSize:11,fontWeight:800,letterSpacing:0.6,color:c.scheme == "light" ? "#FFFFFF" : "#0B0E13",background:col,borderRadius:3,padding:"1px 5px",lineHeight:"15px",flexShrink:0}}>{p.code}</span>;
}

// Terminal panel for the Market Intelligence Home: a slim header bar (code
// tag, title, live dot, right node) over a dense body.
// props: title, sub (shown as a tooltip and a small grey line), code, accent
//        (colour of the 2px top rule), right (node), children, testid,
//        onClick (optional: the whole card opens its full view, Dec 18)
export function HubCard(p){
  var c = useTheme().c;
  return (
    <div data-testid={p.testid} onClick={p.onClick} style={{cursor:p.onClick ? "pointer" : "default",background:c.card,border:"1px solid "+c.border,borderTop:"2px solid "+(p.accent || c.blue),borderRadius:6,boxSizing:"border-box",width:"100%",minWidth:0,display:"flex",flexDirection:"column",overflow:"hidden"}}>
      <div title={p.sub || ""} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"6px 10px",background:c.card2,borderBottom:"1px solid "+c.border,minHeight:32,boxSizing:"border-box"}}>
        <div style={{display:"flex",alignItems:"center",gap:7,minWidth:0}}>
          {p.code ? <FnTag code={p.code}/> : null}
          <span style={{fontSize:12,fontWeight:800,color:c.text1,letterSpacing:0.3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",minWidth:0}}>{p.title}</span>
        </div>
        {p.right ? <div style={{flexShrink:0,display:"flex",alignItems:"center"}}>{p.right}</div> : null}
      </div>
      <div style={{padding:"8px 10px 9px",display:"flex",flexDirection:"column",gap:8,flex:1,minWidth:0}}>
        {p.sub ? <div style={{fontSize:11,color:c.text3,lineHeight:1.3}}>{p.sub}</div> : null}
        {p.children}
      </div>
    </div>
  );
}
