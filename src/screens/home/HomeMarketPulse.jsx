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
// props: mm (shared market feed), scan (useScannerData), setTab, compact
// Rules: no backtick, no triple-equals, ASCII only.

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
      <div style={{display:"grid",gridTemplateColumns:"repeat(3, minmax(0, 1fr))",flex:compact ? "1 1 100%" : 1,width:compact ? "100%" : "auto",minWidth:0}}>
        {cells.map(function(x, i){
          return (
            <div key={x.id} data-testid="pulse-cell" style={{display:"flex",flexDirection:"column",gap:1,padding:compact ? "6px 8px" : "6px 12px",borderLeft:i ? "1px solid "+c.border : "none",minWidth:0}}>
              <span style={{fontSize:10,fontWeight:800,letterSpacing:0.5,color:c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{x.label.toUpperCase()}</span>
              <span style={{...NUM,color:x.value != null ? toneCol(x.tone) : c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{x.value != null ? x.value : "Data unavailable"}</span>
              {x.sub ? <span style={{fontSize:11,fontWeight:600,color:c.text2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",fontVariantNumeric:"tabular-nums"}}>{x.sub}</span> : null}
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
