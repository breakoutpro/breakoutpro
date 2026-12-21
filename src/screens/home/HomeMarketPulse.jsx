import { useTheme } from "../../theme/ThemeProvider";
import { useFiiDii } from "../../state/fiiDiiFeed";
import { useOptionChainSnapshot } from "../../hooks/useOptionChainSnapshot";
import { pulseStrip } from "./homePulseModel";
import { FnTag } from "./HomeUi";
import { NUM } from "../../theme/numeric";

// BreakoutPro - home/HomeMarketPulse.jsx
// "AI Market Pulse" on the logged-in Home. Dec 18 (round 5, his ask): a
// compact one-row strip, not a big card: NIFTY (level, % vs previous close,
// position against today's CPR), FII / DII net cash flow (Rs crore, NSE
// daily report) and NIFTY PCR, all in the one bold number style. Phone: the
// same 3 cells in a 3-column mini strip under the title (Dec 19 fix: the
// cells now take the full width on the phone, they were squeezed to 0).
// Data-only wording (no Bullish / Bearish, no buy / sell): Breakout Pro is
// not SEBI registered. Missing value -> "Data unavailable". The link opens
// AI Market Guardian.
// Dec 21 (his ask): short labels (NIFTY BIAS, FII / DII, PCR) and no "..."
// on any number: on the phone the FII / DII cell gets the most width, the
// number is 12px, and each sub fact sits on its own short line. A value that
// still does not fit wraps at a space; it is never cut.
// props: mm (shared market feed), scan (useScannerData), setTab, compact
// Rules: no backtick, no triple-equals, ASCII only.

// Phone columns: NIFTY BIAS, FII / DII (widest, crore figures), PCR (short).
var PHONE_COLS = "minmax(0, 1fr) minmax(0, 1.35fr) minmax(0, 0.75fr)";

export default function HomeMarketPulse(props){
  var c = useTheme().c;
  var go = props.setTab || function(){};
  var mm = props.mm || {};
  var compact = !!props.compact;
  var fd = useFiiDii();
  var snap = useOptionChainSnapshot("NIFTY");
  var q = mm.data && mm.data.indices ? mm.data.indices.NIFTY : null;
  var cells = pulseStrip(q, props.scan ? props.scan.levels : null, fd, snap.summary, { pcrLastSession:!!snap.lastSession });
  function toneCol(t){ return t == "up" ? c.up : (t == "down" ? c.down : c.text1); }
  return (
    <div data-testid="home-market-pulse" style={{display:"flex",alignItems:"stretch",flexWrap:compact ? "wrap" : "nowrap",background:c.card,border:"1px solid "+c.border,borderLeft:"2px solid "+c.blue,borderRadius:6,boxSizing:"border-box",width:"100%",minWidth:0,overflow:"hidden"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:7,padding:compact ? "6px 10px" : "0 12px",background:c.card2,borderRight:compact ? "none" : "1px solid "+c.border,borderBottom:compact ? "1px solid "+c.border : "none",flexShrink:0,width:compact ? "100%" : "auto",boxSizing:"border-box"}}>
        <span style={{display:"flex",alignItems:"center",gap:7}}>
          <FnTag code="AI"/>
          <span style={{fontSize:12,fontWeight:800,color:c.text1,whiteSpace:"nowrap"}}>AI Market Pulse</span>
        </span>
        {compact ? <button type="button" onClick={function(){ go("guardian"); }} style={{background:"none",border:"none",color:c.blue,fontSize:11,fontWeight:800,cursor:"pointer",padding:0,fontFamily:"inherit",whiteSpace:"nowrap"}}>AI Guardian &#8250;</button> : null}
      </div>
      <div style={{display:"grid",gridTemplateColumns:compact ? PHONE_COLS : "repeat(3, minmax(0, 1fr))",flex:compact ? "1 1 100%" : 1,width:compact ? "100%" : "auto",minWidth:0}}>
        {cells.map(function(x, i){
          var subs = x.subs || (x.sub ? [x.sub] : []);
          return (
            <div key={x.id} data-testid="pulse-cell" title={x.label + ": " + (x.value != null ? x.value : "Data unavailable") + (subs.length ? " | " + subs.join(" | ") : "")} style={{display:"flex",flexDirection:"column",gap:1,padding:compact ? "6px 6px" : "6px 12px",borderLeft:i ? "1px solid "+c.border : "none",minWidth:0}}>
              <span style={{fontSize:10,fontWeight:800,letterSpacing:0.4,color:c.text3,whiteSpace:"nowrap"}}>{x.label.toUpperCase()}</span>
              <span style={{...NUM,fontSize:compact ? 12 : NUM.fontSize,lineHeight:1.25,color:x.value != null ? toneCol(x.tone) : c.text3,whiteSpace:compact ? "normal" : "nowrap",overflowWrap:"normal",wordBreak:"keep-all"}}>{x.value != null ? x.value : "Data unavailable"}</span>
              {subs.map(function(t){
                return <span key={t} style={{fontSize:compact ? 10.5 : 11,fontWeight:600,lineHeight:1.3,color:c.text2,whiteSpace:compact ? "normal" : "nowrap",fontVariantNumeric:"tabular-nums"}}>{t}</span>;
              })}
            </div>
          );
        })}
      </div>
      {compact ? null : (
        <button type="button" onClick={function(){ go("guardian"); }} style={{flexShrink:0,background:"none",border:"none",borderLeft:"1px solid "+c.border,color:c.blue,fontSize:11,fontWeight:800,cursor:"pointer",padding:"0 12px",fontFamily:"inherit",whiteSpace:"nowrap"}}>AI Guardian &#8250;</button>
      )}
    </div>
  );
}
