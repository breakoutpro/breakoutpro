import { useTheme } from "../../theme/ThemeProvider";
import { useFiiDii } from "../../state/fiiDiiFeed";
import { useOptionChainSnapshot } from "../../hooks/useOptionChainSnapshot";
import { pulseLines } from "./homePulseModel";
import { HubCard } from "./HomeUi";
import { NUM } from "../../theme/numeric";

// BreakoutPro - home/HomeMarketPulse.jsx
// "AI Market Pulse" on the logged-in Home (Dec 18, his ask): a compact
// 3-line live summary that replaces the separate AI Market Guardian card:
//   1 NIFTY level and change, and where it sits against today's CPR
//   2 FII / DII net cash flow (NSE daily report, Rs crore)
//   3 NIFTY PCR and max pain from the live option chain, Data Only
// Data-only wording (no Bullish / Bearish, no buy / sell): Breakout Pro is
// not SEBI registered. Lines are built from the live numbers on screen.
// Missing value -> "Data unavailable". A link opens AI Market Guardian.
// props: mm (shared market feed), scan (useScannerData), setTab
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeMarketPulse(props){
  var c = useTheme().c;
  var go = props.setTab || function(){};
  var mm = props.mm || {};
  var fd = useFiiDii();
  var snap = useOptionChainSnapshot("NIFTY");
  var q = mm.data && mm.data.indices ? mm.data.indices.NIFTY : null;
  var lines = pulseLines(q, props.scan ? props.scan.levels : null, fd, snap.summary);
  var dots = { nifty:c.blue, flow:c.warn, pcr:c.up };
  var right = <button type="button" onClick={function(){ go("guardian"); }} style={{background:"none",border:"none",color:c.blue,fontSize:11,fontWeight:800,cursor:"pointer",padding:0,fontFamily:"inherit",whiteSpace:"nowrap"}}>AI Guardian &#8250;</button>;
  return (
    <HubCard testid="home-market-pulse" code="AI" title="AI Market Pulse" accent={c.blue} right={right}>
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {lines.map(function(l){
          return (
            <div key={l.id} style={{display:"flex",gap:9,alignItems:"flex-start",minWidth:0}}>
              <span style={{width:7,height:7,borderRadius:"50%",background:dots[l.id],marginTop:5,flexShrink:0}}></span>
              <span style={{display:"flex",flexDirection:"column",gap:2,minWidth:0}}>
                <span style={{fontSize:11,fontWeight:800,letterSpacing:0.5,color:c.text3}}>{l.label}</span>
                <span style={{...NUM,color:l.text ? c.text1 : c.text3,lineHeight:1.35,overflowWrap:"anywhere"}}>{l.text || "Data unavailable"}</span>
              </span>
            </div>
          );
        })}
      </div>
      <div style={{fontSize:11,color:c.text3,marginTop:"auto"}}>Summary of live data. Data only, not advice.</div>
    </HubCard>
  );
}
