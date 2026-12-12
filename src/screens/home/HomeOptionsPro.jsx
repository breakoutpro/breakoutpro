import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useOptionChainSnapshot } from "../../hooks/useOptionChainSnapshot";
import { pcrCalc, shortOi } from "../../state/optionsModel";
import { Section, Chip, num, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeOptionsPro.jsx
// Options Intelligence Pro, compact, right on Home: Max Pain, PCR, Call
// Wall / Put Wall, OI Builder and ATM IV (for IV Crush) for NIFTY or BANK
// NIFTY, nearest expiry. Each tile opens its full section in Options
// Intelligence Pro (props.onOptions(sectionId)) - one click from Home.
// DATA: the real option chain (/api/market, DhanHQ). When the backend is
// not LIVE/STALE every tile says "Data unavailable" with the reason - no
// sample numbers. The PCR CALCULATOR works on numbers the user types and
// is labelled as a calculator. Analysis only: no order buttons.
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

function ago(ms){
  if(!ms) return "";
  var d = Math.max(0, Math.round((Date.now() - ms) / 60000));
  return d < 1 ? "just now" : (d < 60 ? d + "m ago" : Math.round(d / 60) + "h ago");
}

function Tile(p){
  var c = useTheme().c;
  return (
    <button type="button" onClick={p.onClick} style={{textAlign:"left",background:c.card2 || c.bg,border:"1px solid "+c.border,borderRadius:6,padding:"6px 8px",cursor:"pointer",fontFamily:"inherit",minWidth:0,color:c.text1}}>
      <div style={{fontSize:9.5,fontWeight:800,color:c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.label}</div>
      <div style={{fontSize:14,fontWeight:800,color:p.has ? (p.col || c.text1) : c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",...TNUM}}>{p.has ? p.value : "Data unavailable"}</div>
      {p.sub ? <div style={{fontSize:9.5,color:c.text2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.sub}</div> : null}
    </button>
  );
}

export default function HomeOptionsPro(props){
  var c = useTheme().c;
  var [sym, setSym] = useState("NIFTY");
  var [put, setPut] = useState("");
  var [call, setCall] = useState("");
  var snap = useOptionChainSnapshot(sym);
  var s = snap.summary;
  var open = function(id){ if(props.onOptions) props.onOptions(id); };
  var calc = pcrCalc(put, call);
  var pcrCol = s && s.pcr != null ? (s.pcr > 1.2 ? c.up : (s.pcr < 0.8 ? c.down : c.text1)) : c.text1;
  var b = s && s.builders.length ? s.builders[0] : null;
  var inp = {width:"100%",boxSizing:"border-box",background:c.bg,border:"1px solid "+c.border,borderRadius:5,padding:"4px 6px",fontSize:11,color:c.text1,fontFamily:"inherit"};

  var right = (
    <span style={{display:"flex",gap:4}}>
      {["NIFTY", "BANKNIFTY"].map(function(k){
        var on = sym == k;
        return <button key={k} type="button" onClick={function(){ setSym(k); }} style={{background:on?c.blue:"none",border:"1px solid "+(on?c.blue:c.border),borderRadius:12,padding:"2px 8px",fontSize:9.5,fontWeight:800,color:on?"#FFFFFF":c.text2,cursor:"pointer"}}>{k == "NIFTY" ? "NIFTY" : "BANK NIFTY"}</button>;
      })}
    </span>
  );

  return (
    <Section title="Options Intelligence Pro" right={right} radius={props.radius || 6} mb={props.mb}>
      <div style={{fontSize:10,color:c.text2,marginBottom:6,display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
        {s ? <Chip text={s.status == "LIVE" ? "LIVE CHAIN" : "LAST CHAIN"} color={s.status == "LIVE" ? c.up : c.warn}/> : null}
        <span>{snap.state == "loading" ? "Loading option chain..." : (s ? "Expiry " + (s.expiry || "--") + (s.spot != null ? " \u00b7 Spot " + num(s.spot, 2) : "") + " \u00b7 " + ago(s.updated ? Date.parse(s.updated) : snap.fetchedAt) : "Option chain feed (Dhan) is not connected right now" + (snap.message ? ": " + snap.message : "."))}</span>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(118px, 1fr))",gap:6}}>
        <Tile label="MAX PAIN" has={s && s.maxPain != null} value={s ? num(s.maxPain, 0) : ""} sub={s && s.atm != null ? "ATM " + num(s.atm, 0) : null} onClick={function(){ open("maxpain"); }}/>
        <Tile label="PCR (OI)" has={s && s.pcr != null} value={s && s.pcr != null ? s.pcr.toFixed(2) : ""} col={pcrCol} sub={s && s.pcr != null ? (s.pcr > 1.2 ? "Bullish" : (s.pcr < 0.8 ? "Bearish" : "Neutral")) : null} onClick={function(){ open("pcr"); }}/>
        <Tile label="CALL WALL" has={s && s.callWall} value={s && s.callWall ? num(s.callWall.strike, 0) : ""} col={c.down} sub={s && s.callWall ? "OI " + shortOi(s.callWall.oi) : null} onClick={function(){ open("walls"); }}/>
        <Tile label="PUT WALL" has={s && s.putWall} value={s && s.putWall ? num(s.putWall.strike, 0) : ""} col={c.up} sub={s && s.putWall ? "OI " + shortOi(s.putWall.oi) : null} onClick={function(){ open("walls"); }}/>
        <Tile label="OI BUILDER" has={!!b} value={b ? num(b.strike, 0) + " " + b.side : ""} col={b ? (b.side == "CE" ? c.down : c.up) : null} sub={b ? "+" + shortOi(b.add) + " OI added" : null} onClick={function(){ open("oibuilder"); }}/>
        <Tile label="ATM IV (IV CRUSH)" has={s && s.atmIv != null} value={s && s.atmIv != null ? s.atmIv.toFixed(2) + "%" : ""} sub="Open IV Crush" onClick={function(){ open("ivcrush"); }}/>
      </div>
      <div style={{marginTop:7,borderTop:"1px solid "+c.border,paddingTop:6}}>
        <div style={{fontSize:10,fontWeight:800,color:c.text2,marginBottom:4}}>PCR CALCULATOR <span style={{fontWeight:600,color:c.text3}}>(type your own OI numbers)</span></div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr auto",gap:6,alignItems:"center"}}>
          <input aria-label="Total put OI" inputMode="decimal" placeholder="Put OI" value={put} onChange={function(e){ setPut(e.target.value); }} style={inp}/>
          <input aria-label="Total call OI" inputMode="decimal" placeholder="Call OI" value={call} onChange={function(e){ setCall(e.target.value); }} style={inp}/>
          <span style={{fontSize:12,fontWeight:800,minWidth:86,textAlign:"right",color:calc ? (calc.label == "Bullish" ? c.up : (calc.label == "Bearish" ? c.down : c.text1)) : c.text3,...TNUM}}>{calc ? calc.pcr.toFixed(2) + " " + calc.label : "PCR --"}</span>
        </div>
      </div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:5}}>
        <span style={{fontSize:9,color:c.text3}}>Analysis only. Not a trade recommendation.</span>
        <button type="button" onClick={function(){ open(null); }} style={{background:"none",border:"none",fontSize:10,fontWeight:800,color:c.blue,cursor:"pointer",padding:0}}>All option tools &rarr;</button>
      </div>
    </Section>
  );
}
