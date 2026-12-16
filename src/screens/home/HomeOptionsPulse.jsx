import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useOptionChainSnapshot } from "../../hooks/useOptionChainSnapshot";
import { hubText } from "./homeHubLang";
import { optionsBias, wallPosition } from "./homeHubModel";
import { HubCard, num, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeOptionsPulse.jsx
// Card 2 of the Market Intelligence Home: "Options & Smart Money Pulse".
// NIFTY / BANK NIFTY toggle, a big bias pill (Bullish, Bearish or
// Rangebound), PCR, Max Pain, Call Wall and Put Wall, and a range bar from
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
  var bias = optionsBias(s);
  var pos = wallPosition(s);
  var BIAS = { bull:{ t:tx.biasBull, col:c.up }, bear:{ t:tx.biasBear, col:c.down }, range:{ t:tx.biasRange, col:"#EAB308" } };
  var b = bias ? BIAS[bias] : null;

  var right = (
    <span style={{display:"flex",gap:4}}>
      {["NIFTY", "BANKNIFTY"].map(function(k){
        var on = sym == k;
        return <button key={k} type="button" onClick={function(){ setSym(k); }} style={{background:on ? c.blue : "none",border:"1px solid "+(on ? c.blue : c.border),borderRadius:14,padding:"3px 9px",fontSize:10,fontWeight:800,color:on ? "#FFFFFF" : c.text2,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>{k == "NIFTY" ? "NIFTY" : "BANK NIFTY"}</button>;
      })}
    </span>
  );

  var stats = [
    { id:"pcr", label:"PCR (OI)", v:s && s.pcr != null ? s.pcr.toFixed(2) : null, col:c.text1 },
    { id:"maxpain", label:tx.maxPain, v:s && s.maxPain != null ? num(s.maxPain, 0) : null, col:c.text1 },
    { id:"walls", label:tx.callWall, v:s && s.callWall ? num(s.callWall.strike, 0) : null, col:c.down },
    { id:"walls", label:tx.putWall, v:s && s.putWall ? num(s.putWall.strike, 0) : null, col:c.up }
  ];

  var loading = snap.state == "loading";
  var na = loading ? tx.loading : tx.na;

  return (
    <HubCard testid="home-options-pulse" title={tx.pulseTitle} sub={s && s.expiry ? "Expiry " + s.expiry : (loading ? tx.loading : tx.noChain)} accent={c.blue} right={right}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,padding:"10px 12px",borderRadius:10,border:"1px solid "+(b ? b.col : c.border),...TNUM}}>
        <span style={{fontSize:11,fontWeight:700,color:c.text2}}>{tx.bias}</span>
        <span style={{fontSize:18,fontWeight:900,color:b ? b.col : c.text3}}>{b ? b.t : na}</span>
        <span style={{fontSize:11,color:c.text2,whiteSpace:"nowrap"}}>{s && s.spot != null ? tx.spot + " " + num(s.spot, 1) : ""}</span>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2, minmax(0, 1fr))",gap:8}}>
        {stats.map(function(x){
          return (
            <button key={x.label} type="button" onClick={function(){ open(x.id); }}
              style={{display:"flex",flexDirection:"column",alignItems:"flex-start",gap:2,padding:"8px 10px",background:"none",border:"1px solid "+c.border,borderRadius:8,cursor:"pointer",fontFamily:"inherit",textAlign:"left",minWidth:0,...TNUM}}>
              <span style={{fontSize:10,fontWeight:700,color:c.text3}}>{x.label}</span>
              <span style={{fontSize:x.v ? 15 : 11,fontWeight:800,color:x.v ? x.col : c.text3,whiteSpace:"nowrap"}}>{x.v || na}</span>
            </button>
          );
        })}
      </div>
      {pos ? (
        <div>
          <div style={{position:"relative",height:10,borderRadius:6,background:"linear-gradient(90deg, "+c.up+", #EAB308, "+c.down+")",opacity:0.85}}>
            {pos.maxPain != null ? <span title={tx.maxPain} style={{position:"absolute",left:"calc("+pos.maxPain+"% - 1px)",top:-3,width:2,height:16,background:c.text2}}></span> : null}
            {pos.spot != null ? <span title={tx.spot} style={{position:"absolute",left:"calc("+pos.spot+"% - 6px)",top:-2,width:12,height:12,borderRadius:"50%",background:c.card,border:"2px solid "+c.text1}}></span> : null}
          </div>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:10,fontWeight:700,marginTop:4,...TNUM}}>
            <span style={{color:c.up}}>{tx.putWall} {num(pos.lo, 0)}</span>
            <span style={{color:c.text3}}>{"\u25cf " + tx.spot + "  | " + tx.maxPain}</span>
            <span style={{color:c.down}}>{tx.callWall} {num(pos.hi, 0)}</span>
          </div>
        </div>
      ) : null}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginTop:"auto"}}>
        <span style={{fontSize:10,color:c.text3}}>{tx.biasNote}</span>
        <button type="button" onClick={function(){ open(null); }} style={{background:"none",border:"none",fontSize:11,fontWeight:800,color:c.blue,cursor:"pointer",padding:0,whiteSpace:"nowrap",fontFamily:"inherit"}}>{tx.openOptions} &#8250;</button>
      </div>
    </HubCard>
  );
}
