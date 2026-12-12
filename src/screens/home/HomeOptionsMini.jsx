import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useOptionChainSnapshot } from "../../hooks/useOptionChainSnapshot";
import { Section, num, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeOptionsMini.jsx
// Column 3 (bottom) of the clean Home: Options Intelligence Pro quick
// summary - Max Pain, PCR, Call Wall, Put Wall for NIFTY or BANK NIFTY,
// nearest expiry. Each line opens that section in Options Intelligence Pro.
// DATA: the real option chain (DhanHQ via /api/market). When the chain is
// not available every value says "Data unavailable" - no sample numbers.
// Analysis only: no order buttons.
// props: onOptions(sectionId)
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeOptionsMini(props){
  var c = useTheme().c;
  var [sym, setSym] = useState("NIFTY");
  var snap = useOptionChainSnapshot(sym);
  var s = snap.summary;
  var open = function(id){ if(props.onOptions) props.onOptions(id); };
  var pcrCol = s && s.pcr != null ? (s.pcr > 1.2 ? c.up : (s.pcr < 0.8 ? c.down : c.text1)) : c.text1;
  var lines = [
    { id:"maxpain", label:"Max Pain", has:s && s.maxPain != null, v:s ? num(s.maxPain, 0) : "" },
    { id:"pcr", label:"PCR (OI)", has:s && s.pcr != null, v:s && s.pcr != null ? s.pcr.toFixed(2) : "", col:pcrCol },
    { id:"walls", label:"Call Wall", has:!!(s && s.callWall), v:s && s.callWall ? num(s.callWall.strike, 0) : "", col:c.down },
    { id:"walls", label:"Put Wall", has:!!(s && s.putWall), v:s && s.putWall ? num(s.putWall.strike, 0) : "", col:c.up }
  ];
  var right = (
    <span style={{display:"flex",gap:4}}>
      {["NIFTY", "BANKNIFTY"].map(function(k){
        var on = sym == k;
        return <button key={k} type="button" onClick={function(){ setSym(k); }} style={{background:on ? c.blue : "none",border:"1px solid "+(on ? c.blue : c.border),borderRadius:12,padding:"2px 8px",fontSize:9.5,fontWeight:800,color:on ? "#FFFFFF" : c.text2,cursor:"pointer",fontFamily:"inherit"}}>{k == "NIFTY" ? "NIFTY" : "BANK NIFTY"}</button>;
      })}
    </span>
  );
  var note = snap.state == "loading" ? "Loading option chain..." : (s ? "Expiry " + (s.expiry || "--") : "Option chain feed is not connected right now.");

  return (
    <Section title="Options Intelligence Pro" right={right} radius={6} mb={0}>
      <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:"0 10px"}}>
        {lines.map(function(l){
          return (
            <button key={l.label} type="button" onClick={function(){ open(l.id); }}
              style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:6,padding:"5px 0",background:"none",border:"none",borderTop:"1px solid "+c.border,cursor:"pointer",fontFamily:"inherit",minWidth:0,...TNUM}}>
              <span style={{fontSize:10.5,fontWeight:700,color:c.text2,whiteSpace:"nowrap"}}>{l.label}</span>
              <span style={{fontSize:l.has ? 12 : 10,fontWeight:800,color:l.has ? (l.col || c.text1) : c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{l.has ? l.v : "Data unavailable"}</span>
            </button>
          );
        })}
      </div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginTop:4}}>
        <span style={{fontSize:9,color:c.text3,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{note}</span>
        <button type="button" onClick={function(){ open(null); }} style={{background:"none",border:"none",fontSize:10,fontWeight:800,color:c.blue,cursor:"pointer",padding:0,whiteSpace:"nowrap",fontFamily:"inherit"}}>Open Options &rarr;</button>
      </div>
    </Section>
  );
}
