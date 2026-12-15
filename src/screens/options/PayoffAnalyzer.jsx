// BreakoutPro - src/screens/options/PayoffAnalyzer.jsx
// Interactive Options Strategy Payoff Analyzer (Sensibull / Opstra style), at expiry.
// Pick a ready strategy or build legs (Buy / Sell, CE / PE, strike, premium, lots). Premiums
// are filled from the live chain when it loads; otherwise the user types them. Shows the
// payoff curve, max profit, max loss, breakevens and net premium. Practice maths only:
// nothing is placed anywhere - Breakout Pro is not a broker.
// Props: sym, setSym. Rules: no backtick, no triple-equals, ASCII only.

import { useEffect, useMemo, useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLiveChain } from "./useLiveChain";
import { SymbolToggle } from "./OptionsLiveAnalytics";
import { PRESETS, presetLegs, payoffCurve, payoffStats, chainPremium, strikeStep, LOT_SIZE } from "../../state/optionsAnalytics";

var NUM = { fontVariantNumeric:"tabular-nums" };
var DEFAULT_STEP = { NIFTY:50, BANKNIFTY:100 };

function rs(v){
  if(v == null) return "Unlimited";
  var s = Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits:0 });
  return (v < 0 ? "-Rs " : "Rs ") + s;
}

function Chart(props){
  var c = useTheme().c;
  var pts = props.points;
  if(!pts.length) return null;
  var W = 640, H = 200, P = 6;
  var lo = pts[0].price, hi = pts[pts.length - 1].price;
  var ys = pts.map(function(p){ return p.pnl; });
  var mn = Math.min(0, Math.min.apply(null, ys)), mx = Math.max(0, Math.max.apply(null, ys));
  if(mx == mn) { mx += 1; mn -= 1; }
  function X(p){ return P + (p - lo) / (hi - lo) * (W - 2 * P); }
  function Y(v){ return P + (mx - v) / (mx - mn) * (H - 2 * P); }
  var d = pts.map(function(p, i){ return (i ? "L" : "M") + X(p.price).toFixed(1) + " " + Y(p.pnl).toFixed(1); }).join(" ");
  var zero = Y(0);
  var area = d + " L" + X(hi).toFixed(1) + " " + zero.toFixed(1) + " L" + X(lo).toFixed(1) + " " + zero.toFixed(1) + " Z";
  return (
    <svg viewBox={"0 0 " + W + " " + H} style={{width:"100%",height:"auto",display:"block"}} role="img" aria-label="Payoff at expiry">
      <defs>
        <clipPath id="bpPayUp"><rect x="0" y="0" width={W} height={zero}/></clipPath>
        <clipPath id="bpPayDn"><rect x="0" y={zero} width={W} height={H - zero}/></clipPath>
      </defs>
      <path d={area} fill={c.up} opacity="0.14" clipPath="url(#bpPayUp)"/>
      <path d={area} fill={c.down} opacity="0.14" clipPath="url(#bpPayDn)"/>
      <line x1="0" x2={W} y1={zero} y2={zero} stroke={c.border} strokeWidth="1"/>
      {props.spot != null && props.spot >= lo && props.spot <= hi ? <line x1={X(props.spot)} x2={X(props.spot)} y1="0" y2={H} stroke={c.blue} strokeDasharray="4 4" strokeWidth="1"/> : null}
      {props.breakevens.map(function(b){ return b >= lo && b <= hi ? <circle key={b} cx={X(b)} cy={zero} r="3.5" fill={c.gold || c.warn}/> : null; })}
      <path d={d} fill="none" stroke={c.text1} strokeWidth="2"/>
      <text x={P} y={H - 4} fontSize="11" fill={c.text3}>{Math.round(lo).toLocaleString("en-IN")}</text>
      <text x={W - P} y={H - 4} fontSize="11" fill={c.text3} textAnchor="end">{Math.round(hi).toLocaleString("en-IN")}</text>
    </svg>
  );
}

export default function PayoffAnalyzer(props){
  var c = useTheme().c;
  var sym = props.sym;
  var live = useLiveChain(sym);
  var strikes = live.chain ? live.chain.strikes : null;
  var spot = live.chain ? live.chain.underlyingLtp : null;
  var atm = live.chain ? live.chain.atmStrike : null;
  var step = strikeStep(strikes) || DEFAULT_STEP[sym];
  var [lotSize, setLotSize] = useState(LOT_SIZE[sym]);
  var [legs, setLegs] = useState([]);
  var [preset, setPreset] = useState("bullcall");
  var [manualSpot, setManualSpot] = useState("");

  useEffect(function(){ setLotSize(LOT_SIZE[sym]); setLegs([]); }, [sym]);

  var base = spot != null ? spot : (parseFloat(manualSpot) || null);
  var baseAtm = atm != null ? atm : (base != null ? Math.round(base / step) * step : null);

  function fill(l){
    var p = chainPremium(strikes, l.strike, l.type);
    return p != null ? Object.assign({}, l, { premium:p }) : l;
  }
  function usePreset(id){
    setPreset(id);
    if(baseAtm == null) return;
    setLegs(presetLegs(id, baseAtm, step).map(fill));
  }
  // First load of a chain (or a typed spot): start with the selected preset.
  useEffect(function(){ if(!legs.length && baseAtm != null) setLegs(presetLegs(preset, baseAtm, step).map(fill)); }, [baseAtm, live.state]);

  function setLeg(i, k, v){
    setLegs(legs.map(function(l, j){
      if(j != i) return l;
      var n = Object.assign({}, l); n[k] = v;
      if(k == "strike" || k == "type"){ var p = chainPremium(strikes, n.strike, n.type); if(p != null) n.premium = p; }
      return n;
    }));
  }
  function addLeg(){ setLegs(legs.concat([fill({ side:"buy", type:"CE", strike:baseAtm || 0, premium:0, lots:1 })])); }
  function delLeg(i){ setLegs(legs.filter(function(l, j){ return j != i; })); }

  var curve = useMemo(function(){ return payoffCurve(legs, base, lotSize, 120); }, [JSON.stringify(legs), base, lotSize]);
  var stats = useMemo(function(){ return payoffStats(legs, base, lotSize); }, [JSON.stringify(legs), base, lotSize]);

  var inp = Object.assign({background:c.card2 || c.card,border:"1px solid "+c.border,borderRadius:7,padding:"6px 7px",color:c.text1,fontSize:12,width:"100%",boxSizing:"border-box",fontFamily:"inherit"}, NUM);

  return (
    <div data-testid="payoff-analyzer">
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,flexWrap:"wrap",marginBottom:10}}>
        <SymbolToggle sym={sym} setSym={props.setSym}/>
        <span style={Object.assign({fontSize:11,color:c.text3}, NUM)}>{spot != null ? "Spot " + spot.toLocaleString("en-IN") + " \u00b7 live chain premiums" : live.state == "loading" ? "Loading live chain..." : "Live chain unavailable: type spot and premiums"}</span>
      </div>

      {spot == null && live.state != "loading" ? (
        <label style={{display:"block",fontSize:12,color:c.text2,marginBottom:10}}>Spot price
          <input inputMode="decimal" value={manualSpot} onChange={function(e){ setManualSpot(e.target.value); }} placeholder="e.g. index level" style={Object.assign({}, inp, {marginTop:4,maxWidth:200})}/>
        </label>
      ) : null}

      <div style={{display:"flex",gap:6,overflowX:"auto",paddingBottom:6,marginBottom:8}}>
        {PRESETS.map(function(p){
          var on = preset == p.id;
          return <button key={p.id} onClick={function(){ usePreset(p.id); }} style={{flexShrink:0,background:on ? c.blueSoft : c.card,border:"1px solid " + (on ? c.blue : c.border),color:on ? c.blue : c.text2,borderRadius:16,padding:"6px 10px",fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>{p.label}</button>;
        })}
      </div>

      <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:10}}>
        <div style={{display:"grid",gridTemplateColumns:"0.9fr 0.8fr 1.1fr 1fr 0.7fr 26px",gap:6,fontSize:11,color:c.text3,fontWeight:700,marginBottom:6}}>
          <span>Side</span><span>Type</span><span>Strike</span><span>Premium</span><span>Lots</span><span></span>
        </div>
        {legs.map(function(l, i){
          return (
            <div key={i} style={{display:"grid",gridTemplateColumns:"0.9fr 0.8fr 1.1fr 1fr 0.7fr 26px",gap:6,marginBottom:6,alignItems:"center"}}>
              <select value={l.side} onChange={function(e){ setLeg(i, "side", e.target.value); }} style={Object.assign({}, inp, {color:l.side == "buy" ? c.up : c.down,fontWeight:800})}><option value="buy">Buy</option><option value="sell">Sell</option></select>
              <select value={l.type} onChange={function(e){ setLeg(i, "type", e.target.value); }} style={inp}><option value="CE">CE</option><option value="PE">PE</option></select>
              <input inputMode="decimal" value={l.strike} onChange={function(e){ setLeg(i, "strike", e.target.value); }} style={inp}/>
              <input inputMode="decimal" value={l.premium} onChange={function(e){ setLeg(i, "premium", e.target.value); }} style={inp}/>
              <input inputMode="numeric" value={l.lots} onChange={function(e){ setLeg(i, "lots", e.target.value); }} style={inp}/>
              <button aria-label="Remove leg" onClick={function(){ delLeg(i); }} style={{background:"none",border:"none",color:c.text3,fontSize:16,cursor:"pointer",padding:0}}>&#215;</button>
            </div>
          );
        })}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginTop:4,flexWrap:"wrap"}}>
          <button onClick={addLeg} disabled={legs.length >= 6} style={{background:c.blueSoft,border:"none",borderRadius:8,padding:"6px 10px",color:c.blue,fontSize:12,fontWeight:800,cursor:"pointer"}}>+ Add leg</button>
          <label style={{fontSize:12,color:c.text2,display:"flex",alignItems:"center",gap:6}}>Lot size
            <input inputMode="numeric" value={lotSize} onChange={function(e){ setLotSize(e.target.value); }} style={Object.assign({}, inp, {width:64})}/>
          </label>
        </div>
      </div>

      {stats ? (
        <div>
          <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:"10px 8px 4px",marginTop:10}}><Chart points={curve} spot={base} breakevens={stats.breakevens}/></div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(130px, 1fr))",gap:8,marginTop:10}}>
            {[
              ["Max profit", rs(stats.maxProfit), stats.maxProfit == null || stats.maxProfit > 0 ? c.up : c.text1],
              ["Max loss", stats.maxLoss == null ? "Unlimited" : rs(stats.maxLoss), c.down],
              ["Breakeven", stats.breakevens.length ? stats.breakevens.map(function(b){ return Math.round(b).toLocaleString("en-IN"); }).join(" / ") : "--", c.text1],
              [stats.netPremium >= 0 ? "Net credit" : "Net debit", rs(Math.abs(stats.netPremium)), c.text1],
              ["P&L at spot (expiry)", stats.atSpot == null ? "--" : rs(stats.atSpot), stats.atSpot == null ? c.text1 : stats.atSpot >= 0 ? c.up : c.down]
            ].map(function(x){
              return (
                <div key={x[0]} style={{background:c.card,border:"1px solid "+c.border,borderRadius:10,padding:"8px 10px"}}>
                  <div style={{fontSize:11,color:c.text3,fontWeight:700}}>{x[0]}</div>
                  <div style={Object.assign({fontSize:14,fontWeight:900,color:x[2],marginTop:3}, NUM)}>{x[1]}</div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{fontSize:12,color:c.text3,marginTop:10}}>Add at least one leg with a strike, premium and lots to see the payoff.</div>
      )}
      <div style={{fontSize:11,color:c.text3,marginTop:10,lineHeight:1.5}}>Payoff at expiry, before brokerage, taxes and margin. Check NSE's current lot size. Practice maths only; Breakout Pro does not place orders.</div>
    </div>
  );
}
