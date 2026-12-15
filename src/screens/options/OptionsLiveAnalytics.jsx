// BreakoutPro - src/screens/options/OptionsLiveAnalytics.jsx
// Live option-chain analytics (Sensibull / Opstra / Quantsapp style), read-only:
// PCR (OI and volume), Max Pain, spot / ATM, and OI Buildup per strike, classified from
// each leg's price change and OI change vs the previous session:
//   Long Buildup, Short Covering, Short Buildup, Long Unwinding.
// Every number comes from the live chain; when the chain is unavailable an empty state shows.
// Props: sym, setSym, onPayoff. Rules: no backtick, no triple-equals, ASCII only.

import { useTheme } from "../../theme/ThemeProvider";
import { useLiveChain, clockIst } from "./useLiveChain";
import { BUILDUP, buildupRows, buildupTotals } from "../../state/optionsAnalytics";
import { shortOi } from "../../state/optionsModel";

var NUM = { fontVariantNumeric:"tabular-nums" };

function fmt(v, d){ return v == null || !isFinite(v) ? "--" : Number(v).toLocaleString("en-IN", { minimumFractionDigits:d || 0, maximumFractionDigits:d || 0 }); }

export function SymbolToggle(props){
  var c = useTheme().c;
  return (
    <div style={{display:"flex",gap:6}}>
      {["NIFTY","BANKNIFTY"].map(function(s){
        var on = props.sym == s;
        return <button key={s} onClick={function(){ props.setSym(s); }} style={{background:on ? c.blueSoft : c.card,border:"1px solid " + (on ? c.blue : c.border),color:on ? c.blue : c.text2,borderRadius:8,padding:"6px 10px",fontSize:12,fontWeight:800,cursor:"pointer"}}>{s == "BANKNIFTY" ? "BANK NIFTY" : s}</button>;
      })}
    </div>
  );
}

function Stat(props){
  var c = useTheme().c;
  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:10,padding:"9px 10px",minWidth:0}}>
      <div style={{fontSize:11,color:c.text3,fontWeight:700}}>{props.label}</div>
      <div style={Object.assign({fontSize:15,fontWeight:900,color:props.color || c.text1,marginTop:3}, NUM)}>{props.value}</div>
      {props.sub ? <div style={{fontSize:11,color:c.text3,marginTop:2}}>{props.sub}</div> : null}
    </div>
  );
}

function Tag(props){
  var c = useTheme().c;
  var b = props.b;
  if(!b || !b.key) return <span style={{color:c.text3,fontSize:11}}>--</span>;
  var info = BUILDUP[b.key];
  var col = info.tone == "up" ? c.up : c.down;
  return (
    <div title={info.help}>
      <div style={{fontSize:11,fontWeight:800,color:col}}>{info.label}</div>
      <div style={Object.assign({fontSize:11,color:c.text3}, NUM)}>{(b.oiChg > 0 ? "+" : "") + shortOi(b.oiChg) + " OI"}</div>
    </div>
  );
}

export default function OptionsLiveAnalytics(props){
  var c = useTheme().c;
  var live = useLiveChain(props.sym);
  var oc = live.chain;

  var head = (
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:10,flexWrap:"wrap"}}>
      <SymbolToggle sym={props.sym} setSym={props.setSym}/>
      <span style={{fontSize:11,color:c.text3}}>{oc ? "Expiry " + oc.expiry + " \u00b7 updated " + clockIst(live.fetchedAt) + " IST" : ""}</span>
    </div>
  );

  if(live.state != "ok"){
    return (
      <div data-testid="options-live">
        {head}
        <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:16,fontSize:12,color:c.text3,lineHeight:1.6}}>
          {live.state == "loading" ? "Loading the live option chain..." :
            "Data unavailable. The live option chain did not load" + (live.message ? " (" + live.message + ")" : "") + ", so PCR, Max Pain and OI buildup are not shown. The payoff analyzer still works with premiums you type."}
        </div>
      </div>
    );
  }

  var rows = buildupRows(oc.strikes);
  var tot = buildupTotals(rows);
  var pcr = oc.pcrOi;
  var pcrTone = pcr == null ? c.text1 : pcr > 1.2 ? c.up : pcr < 0.8 ? c.down : c.text1;

  return (
    <div data-testid="options-live">
      {head}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(120px, 1fr))",gap:8,marginBottom:12}}>
        <Stat label="Spot" value={fmt(oc.underlyingLtp, 2)} sub={"ATM " + fmt(oc.atmStrike)}/>
        <Stat label="PCR (OI)" value={pcr == null ? "--" : pcr.toFixed(2)} color={pcrTone} sub={pcr == null ? "" : pcr > 1.2 ? "Put-heavy" : pcr < 0.8 ? "Call-heavy" : "Balanced"}/>
        <Stat label="PCR (Volume)" value={oc.pcrVolume == null ? "--" : oc.pcrVolume.toFixed(2)}/>
        <Stat label="Max Pain" value={fmt(oc.maxPain)} sub={oc.maxPain != null && oc.underlyingLtp != null ? (oc.underlyingLtp - oc.maxPain > 0 ? "Spot above by " : "Spot below by ") + fmt(Math.abs(oc.underlyingLtp - oc.maxPain)) : ""}/>
        <Stat label="Call wall" value={oc.highestCallOi ? fmt(oc.highestCallOi.strike) : "--"} sub="Highest CE OI"/>
        <Stat label="Put wall" value={oc.highestPutOi ? fmt(oc.highestPutOi.strike) : "--"} sub="Highest PE OI"/>
      </div>

      <div style={{fontSize:12,color:c.text2,fontWeight:800,letterSpacing:0.6,margin:"4px 0 8px"}}>OI BUILDUP BY STRIKE</div>
      {tot.total == 0 ? (
        <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:14,fontSize:12,color:c.text3}}>Data unavailable. The feed did not include previous close and previous OI for these strikes, so buildup can't be classified.</div>
      ) : (
        <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,overflow:"hidden"}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 0.8fr 1fr",padding:"8px 12px",fontSize:11,fontWeight:800,color:c.text3,borderBottom:"1px solid "+c.border}}>
            <span>CALLS (CE)</span><span style={{textAlign:"center"}}>STRIKE</span><span style={{textAlign:"right"}}>PUTS (PE)</span>
          </div>
          {rows.map(function(r){
            var atm = r.strike == oc.atmStrike;
            return (
              <div key={r.strike} style={{display:"grid",gridTemplateColumns:"1fr 0.8fr 1fr",alignItems:"center",padding:"7px 12px",borderBottom:"1px solid "+c.border,background:atm ? c.blueSoft : "transparent"}}>
                <Tag b={r.ce}/>
                <span style={Object.assign({textAlign:"center",fontSize:12,fontWeight:800,color:atm ? c.blue : c.text1}, NUM)}>{fmt(r.strike)}</span>
                <div style={{textAlign:"right"}}><Tag b={r.pe}/></div>
              </div>
            );
          })}
          <div style={{padding:"9px 12px",fontSize:11,color:c.text3,lineHeight:1.6}}>
            {Object.keys(BUILDUP).map(function(k){ return BUILDUP[k].label + ": CE " + tot.CE[k] + ", PE " + tot.PE[k]; }).join("  \u00b7  ")}
          </div>
        </div>
      )}

      {props.onPayoff ? (
        <button onClick={props.onPayoff} style={{marginTop:12,width:"100%",background:c.blueSoft,border:"1px solid "+c.blue,borderRadius:12,padding:"11px 14px",color:c.blue,fontSize:13,fontWeight:800,cursor:"pointer",textAlign:"left"}}>Open Strategy Payoff Analyzer with these premiums &#8250;</button>
      ) : null}
      <div style={{fontSize:11,color:c.text3,marginTop:10,lineHeight:1.5}}>Buildup compares each option's price and OI with the previous session. For learning and analysis only; not a trade recommendation.</div>
    </div>
  );
}
