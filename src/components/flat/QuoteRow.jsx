import { useTheme } from "../../theme/ThemeProvider";
import { changeText } from "../../market/priceFormat.js";

// BreakoutPro - components/flat/QuoteRow.jsx
// Dec 24 (his ask): Investing.com-style flat quote row. No card box: one thin divider line
// under each row.
//   left : bold name (+ optional tiny tag), then a small clock icon, time and "NSE &bull; IT"
//   right: bold tabular price, then the green / red change "\u25B2 +19.00 (+0.07%)" under it
// The clock icon is green while the quote is live and red when the market is closed or the
// price is a close. A missing price shows "--" (never a made-up number).
// props: name, tag, time, venue, live, price, change, pct, onClick, extra (third line), invert
// (VIX: up = red), dense, testid
// Rules: no backtick, no triple-equals, ASCII only.

function fin(v){ return typeof v == "number" && isFinite(v); }

export function fmtPx(v, d){
  if(!fin(v)) return "--";
  var dd = d == null ? 2 : d;
  return v.toLocaleString("en-IN", { minimumFractionDigits:dd, maximumFractionDigits:dd });
}

// Dec 24 (his ask, one format everywhere): "\u25B2 +19.00 (+0.07%)", "\u25BC -194.20 (-0.76%)", or ""
// when there is no real change. Points missing from the feed are worked out from price and %.
export function chgLine(change, pct, price){
  return changeText(change, pct, price);
}

export function ClockIcon(props){
  var col = props.color;
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" style={{flexShrink:0}}>
      <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>
    </svg>
  );
}

export default function QuoteRow(props){
  var c = useTheme().c;
  var dir = fin(props.pct) ? props.pct : (fin(props.change) ? props.change : 0);
  if(props.invert) dir = -dir;
  var col = dir > 0 ? c.up : (dir < 0 ? c.down : c.text2);
  var line = chgLine(props.change, props.pct, props.price);
  var dense = !!props.dense;
  var sub = [props.time, props.venue].filter(function(x){ return x; }).join(" | ");
  var tap = props.onClick;
  return (
    <div data-testid={props.testid || "quote-row"} role={tap ? "button" : undefined} tabIndex={tap ? 0 : undefined}
      onClick={tap} onKeyDown={tap ? function(e){ if(e.key == "Enter") tap(); } : undefined}
      style={{display:"flex",alignItems:"center",gap:12,padding:dense ? "9px 14px" : "11px 14px",borderBottom:"1px solid " + c.border2,cursor:tap ? "pointer" : "default",minWidth:0,background:"transparent"}}>
      <div style={{flex:1,minWidth:0}}>
        <div style={{display:"flex",alignItems:"center",gap:6,minWidth:0}}>
          <span style={{fontSize:dense ? 14 : 15.5,fontWeight:800,color:c.text1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",letterSpacing:-0.1}}>{props.name}</span>
          {props.tag ? <span style={{fontSize:9.5,fontWeight:700,color:c.text3,border:"1px solid " + c.border,borderRadius:3,padding:"0 4px",lineHeight:"14px",flexShrink:0}}>{props.tag}</span> : null}
        </div>
        {sub ? (
          <div style={{display:"flex",alignItems:"center",gap:5,marginTop:3,minWidth:0}}>
            {props.time ? <ClockIcon color={props.live ? c.up : c.down}/> : null}
            <span style={{fontSize:12,color:c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",fontVariantNumeric:"tabular-nums"}}>{sub}</span>
          </div>
        ) : null}
        {props.extra ? <div style={{marginTop:4,minWidth:0}}>{props.extra}</div> : null}
      </div>
      <div style={{textAlign:"right",flexShrink:0,fontVariantNumeric:"tabular-nums"}}>
        <div style={{fontSize:dense ? 14 : 15.5,fontWeight:800,color:fin(props.price) ? c.text1 : c.text3,whiteSpace:"nowrap"}}>{fin(props.price) ? fmtPx(props.price, props.digits) : (props.noPrice || "--")}</div>
        {line ? <div style={{fontSize:12.5,fontWeight:700,color:col,marginTop:3,whiteSpace:"nowrap"}}>{line}</div> : null}
      </div>
    </div>
  );
}

// A flat section title: bold name on the left, optional link on the right, thin rule under it.
export function FlatHead(props){
  var c = useTheme().c;
  return (
    <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:10,padding:props.pad || "14px 14px 8px",borderBottom:props.rule ? "1px solid " + c.border : "none"}}>
      <span style={{fontSize:props.size || 17,fontWeight:900,color:c.text1,letterSpacing:-0.2}}>{props.title}{props.sub ? <span style={{fontSize:12,fontWeight:700,color:c.text3,letterSpacing:0,marginLeft:8}}>{props.sub}</span> : null}</span>
      <span style={{display:"flex",gap:14,alignItems:"baseline"}}>
        {(props.links || []).map(function(l){
          return <button key={l.label} type="button" onClick={l.onClick} style={{background:"none",border:"none",padding:0,color:c.blue,fontSize:12.5,fontWeight:800,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>{l.label} &#8250;</button>;
        })}
      </span>
    </div>
  );
}
