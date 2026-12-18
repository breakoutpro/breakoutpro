import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useOptionChainSnapshot } from "../../hooks/useOptionChainSnapshot";
import { hubText } from "./homeHubLang";
import { wallPosition } from "./homeHubModel";
import { HubCard, num, NUMF } from "./HomeUi";

// BreakoutPro - home/HomeOptionsPulse.jsx
// Card 2 of the Market Intelligence Home: "Options & Smart Money Pulse".
// NIFTY / BANK NIFTY toggle, one data line "PCR 0.68 | Max Pain 25,700"
// marked Data Only (no Bullish / Bearish verdict: Breakout Pro is not SEBI
// registered, Dec 18), Spot, Call Wall and Put Wall, and a range bar from
// the Put Wall to the Call Wall that marks where spot and max pain sit.
// DATA: the real nearest-expiry option chain (DhanHQ via /api/market).
// No chain -> every value says "Data unavailable". Analysis only.
// props: onOptions(sectionId)
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeOptionsPulse(props){
  var c = useTheme().c;
  var tx = hubText(useLang());
  var [sym, setSym] = useState("NIFTY");
  var snap = useOptionChainSnapshot(sym);
  var s = snap.summary;
  var open = function(id){ if(props.onOptions) props.onOptions(id); };
  var pos = wallPosition(s);
  var pcr = s && s.pcr != null ? s.pcr.toFixed(2) : null;
  var mp = s && s.maxPain != null ? num(s.maxPain, 0) : null;

  var right = (
    <span style={{display:"flex",gap:4}}>
      {["NIFTY", "BANKNIFTY"].map(function(k){
        var on = sym == k;
        return <button key={k} type="button" onClick={function(){ setSym(k); }} style={{background:on ? c.blue : "none",border:"1px solid "+(on ? c.blue : c.border),borderRadius:3,padding:"1px 7px",fontSize:11,fontWeight:800,color:on ? "#FFFFFF" : c.text2,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>{k == "NIFTY" ? "NIFTY" : "BANK NIFTY"}</button>;
      })}
    </span>
  );

  var stats = [
    { id:"pcr", label:tx.spot, v:s && s.spot != null ? num(s.spot, 1) : null, col:c.text1 },
    { id:"walls", label:tx.callWall, v:s && s.callWall ? num(s.callWall.strike, 0) : null, col:c.down },
    { id:"walls", label:tx.putWall, v:s && s.putWall ? num(s.putWall.strike, 0) : null, col:c.up }
  ];

  var loading = snap.state == "loading";
  var na = loading ? tx.loading : tx.na;

  return (
    <HubCard testid="home-options-pulse" code="OPT" title={tx.pulseTitle} sub={s && s.expiry ? "Expiry " + s.expiry : (loading ? tx.loading : tx.noChain)} accent={c.blue} right={right}>
      <button type="button" onClick={function(){ open("pcr"); }} data-testid="options-data-line"
        style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:"4px 10px",padding:"6px 10px",borderRadius:4,background:c.bg,border:"1px solid "+c.border,borderLeft:"3px solid "+c.blue,cursor:"pointer",fontFamily:"inherit",textAlign:"left"}}>
        <span style={{fontSize:15,fontWeight:900,color:pcr ? c.text1 : c.text3,...NUMF}}>{pcr || mp ? "PCR " + (pcr || "--") + " | " + tx.maxPain + " " + (mp || "--") : na}</span>
        <span style={{fontSize:11,fontWeight:800,letterSpacing:0.5,color:c.text3,border:"1px solid "+c.border,borderRadius:3,padding:"0 5px",whiteSpace:"nowrap"}}>{tx.bias}</span>
      </button>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3, minmax(0, 1fr))",gap:6}}>
        {stats.map(function(x){
          return (
            <button key={x.label} type="button" onClick={function(){ open(x.id); }}
              style={{display:"flex",flexDirection:"column",alignItems:"flex-start",gap:1,padding:"5px 7px",background:"none",border:"1px solid "+c.border,borderRadius:4,cursor:"pointer",fontFamily:"inherit",textAlign:"left",minWidth:0}}>
              <span style={{fontSize:11,fontWeight:800,letterSpacing:0.3,color:c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%"}}>{x.label}</span>
              <span style={{fontSize:x.v ? 14 : 10,fontWeight:800,color:x.v ? x.col : c.text3,whiteSpace:x.v ? "nowrap" : "normal",lineHeight:1.2,...NUMF}}>{x.v || na}</span>
            </button>
          );
        })}
      </div>
      {pos ? (
        <div>
          <div style={{position:"relative",height:6,borderRadius:3,background:"linear-gradient(90deg, "+c.up+", #EAB308, "+c.down+")",opacity:0.85}}>
            {pos.maxPain != null ? <span title={tx.maxPain} style={{position:"absolute",left:"calc("+pos.maxPain+"% - 1px)",top:-4,width:2,height:14,background:c.text2}}></span> : null}
            {pos.spot != null ? <span title={tx.spot} style={{position:"absolute",left:"calc("+pos.spot+"% - 6px)",top:-3,width:12,height:12,borderRadius:"50%",background:c.card,border:"2px solid "+c.text1}}></span> : null}
          </div>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:11,fontWeight:700,marginTop:5,...NUMF}}>
            <span style={{color:c.up}}>{tx.putWall} {num(pos.lo, 0)}</span>
            <span style={{color:c.text3}}>{"\u25cf " + tx.spot + "  | " + tx.maxPain}</span>
            <span style={{color:c.down}}>{tx.callWall} {num(pos.hi, 0)}</span>
          </div>
        </div>
      ) : null}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginTop:"auto"}}>
        <span style={{fontSize:11,color:c.text3}}>{tx.biasNote}</span>
        <button type="button" onClick={function(){ open(null); }} style={{background:"none",border:"none",fontSize:11,fontWeight:800,color:c.blue,cursor:"pointer",padding:0,whiteSpace:"nowrap",fontFamily:"inherit"}}>{tx.openOptions} &#8250;</button>
      </div>
    </HubCard>
  );
}
