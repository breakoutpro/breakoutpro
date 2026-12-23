import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useResponsive } from "../hooks/useResponsive";
import { brokerageCalc, positionSize, marginCalc, CHARGE_RATES, CHARGE_RATES_AS_OF } from "../utils/tradeCalc";

// BreakoutPro - screens/TradingCalculators.jsx
// "Trading Calculators" in More (Dec 23 audit, his ask): Position Size, Brokerage and Margin.
// Phone: one calculator at a time (tabs). Laptop / desktop: all three side by side, no empty space.
// Every number is computed from what the user types (utils/tradeCalc.js). Nothing is stored.
// Rules: no backtick, no triple-equals, ASCII only.

function inr(v){
  if(v == null || !isFinite(v)) return "--";
  return "\u20b9" + Number(v).toLocaleString("en-IN", { maximumFractionDigits:2 });
}

function Field(props){
  var c = useTheme().c;
  return (
    <label style={{ display:"block", minWidth:0 }}>
      <span style={{ display:"block", fontSize:11, fontWeight:700, color:c.text2, marginBottom:4 }}>{props.label}</span>
      <input inputMode="decimal" value={props.value} onChange={function(e){ props.onChange(e.target.value); }} placeholder={props.placeholder || ""}
        style={{ width:"100%", boxSizing:"border-box", background:c.bg, border:"1px solid " + c.border, borderRadius:8, padding:"9px 10px", color:c.text1, fontSize:14, fontFamily:"inherit", outline:"none", fontVariantNumeric:"tabular-nums" }}/>
    </label>
  );
}

function Row(props){
  var c = useTheme().c;
  return (
    <div style={{ display:"flex", justifyContent:"space-between", gap:10, padding:"6px 0", borderBottom:props.last ? "none" : "1px solid " + c.border2, fontSize:12 }}>
      <span style={{ color:c.text2 }}>{props.label}</span>
      <span style={{ color:props.color || c.text1, fontWeight:props.bold ? 900 : 700, fontVariantNumeric:"tabular-nums", textAlign:"right" }}>{props.value}</span>
    </div>
  );
}

function Panel(props){
  var c = useTheme().c;
  return (
    <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:12, padding:14, minWidth:0 }}>
      <div style={{ fontSize:14, fontWeight:900, color:c.text1 }}>{props.title}</div>
      <div style={{ fontSize:11, color:c.text3, margin:"2px 0 12px" }}>{props.sub}</div>
      {props.children}
    </div>
  );
}

function grid2(){ return { display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:12 }; }

export function PositionSizeCalc(){
  var c = useTheme().c;
  var [cap, setCap] = useState("100000");
  var [risk, setRisk] = useState("1");
  var [entry, setEntry] = useState("");
  var [stop, setStop] = useState("");
  var [lot, setLot] = useState("");
  var r = positionSize(cap, risk, entry, stop, lot);
  return (
    <Panel title="Position Size" sub="How many shares so a stop-loss hit costs only your chosen risk">
      <div style={grid2()}>
        <Field label="Capital (Rs)" value={cap} onChange={setCap}/>
        <Field label="Risk per trade (%)" value={risk} onChange={setRisk}/>
        <Field label="Entry price" value={entry} onChange={setEntry} placeholder="e.g. 303.75"/>
        <Field label="Stop-loss price" value={stop} onChange={setStop} placeholder="e.g. 298"/>
        <Field label="Lot size (F&amp;O, optional)" value={lot} onChange={setLot}/>
      </div>
      {r ? <div>
        <Row label="Quantity" value={r.qty.toLocaleString("en-IN") + (r.lots != null ? " (" + r.lots + " lots)" : "")} bold={true}/>
        <Row label="Amount at risk" value={inr(r.riskAmount)}/>
        <Row label="Risk per share" value={inr(r.riskPerShare)}/>
        <Row label="Position value" value={inr(r.positionValue)}/>
        <Row label="Loss if stop-loss hits" value={inr(r.lossAtStop)} color={c.down}/>
        <Row label="Share of capital used" value={r.capitalPct + "%"} last={true}/>
      </div> : <div style={{ fontSize:12, color:c.text3 }}>Enter capital, risk %, entry and stop-loss to see the size.</div>}
    </Panel>
  );
}

export function BrokerageCalc(){
  var c = useTheme().c;
  var [seg, setSeg] = useState("intraday");
  var [buy, setBuy] = useState("");
  var [sell, setSell] = useState("");
  var [qty, setQty] = useState("");
  var r = brokerageCalc(seg, buy, sell, qty);
  var opt = seg == "options";
  return (
    <Panel title="Brokerage &amp; Charges" sub={"One buy + one sell, typical discount-broker rates (" + CHARGE_RATES_AS_OF + ")"}>
      <div role="group" aria-label="Segment" style={{ display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:4, marginBottom:10 }}>
        {Object.keys(CHARGE_RATES).map(function(k){
          var on = seg == k;
          return <button key={k} type="button" aria-pressed={on} onClick={function(){ setSeg(k); }}
            style={{ background:on ? c.blueSoft : "none", color:on ? c.blue : c.text2, border:"1px solid " + (on ? c.blue : c.border), borderRadius:8, padding:"6px 2px", fontSize:11, fontWeight:800, cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
            {k == "delivery" ? "Delivery" : (k == "intraday" ? "Intraday" : (k == "futures" ? "Futures" : "Options"))}</button>;
        })}
      </div>
      <div style={grid2()}>
        <Field label={opt ? "Buy premium" : "Buy price"} value={buy} onChange={setBuy}/>
        <Field label={opt ? "Sell premium" : "Sell price"} value={sell} onChange={setSell}/>
        <Field label="Quantity" value={qty} onChange={setQty}/>
      </div>
      {r ? <div>
        <Row label="Turnover" value={inr(r.turnover)}/>
        <Row label="Brokerage" value={inr(r.brokerage)}/>
        <Row label="STT" value={inr(r.stt)}/>
        <Row label="Exchange transaction" value={inr(r.txn)}/>
        <Row label="SEBI fee" value={inr(r.sebi)}/>
        <Row label="Stamp duty" value={inr(r.stamp)}/>
        <Row label="GST (18%)" value={inr(r.gst)}/>
        <Row label="Total charges" value={inr(r.total)} bold={true}/>
        <Row label="Points to break even" value={r.breakevenPts}/>
        <Row label="Net P&amp;L after charges" value={inr(r.net)} color={r.net >= 0 ? c.up : c.down} bold={true} last={true}/>
      </div> : <div style={{ fontSize:12, color:c.text3 }}>Enter buy, sell and quantity to see every charge.</div>}
      <div style={{ fontSize:10, color:c.text3, marginTop:8, lineHeight:1.5 }}>NSE rates. DP charges on delivery sells are not included. Your broker&#39;s exact charges may differ.</div>
    </Panel>
  );
}

export function MarginCalc(){
  var c = useTheme().c;
  var [price, setPrice] = useState("");
  var [qty, setQty] = useState("");
  var [pct, setPct] = useState("20");
  var [avail, setAvail] = useState("");
  var r = marginCalc(price, qty, pct, avail);
  return (
    <Panel title="Margin" sub="Funds needed for a position at the margin % your broker asks">
      <div style={grid2()}>
        <Field label="Price" value={price} onChange={setPrice}/>
        <Field label="Quantity" value={qty} onChange={setQty}/>
        <Field label="Margin required (%)" value={pct} onChange={setPct}/>
        <Field label="Funds available (optional)" value={avail} onChange={setAvail}/>
      </div>
      <div role="group" aria-label="Common margin" style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:10 }}>
        {[["Delivery 100%", "100"], ["Intraday 20%", "20"]].map(function(x){
          return <button key={x[1]} type="button" onClick={function(){ setPct(x[1]); }}
            style={{ background:"none", border:"1px solid " + c.border, borderRadius:16, padding:"4px 10px", fontSize:11, fontWeight:700, color:c.text2, cursor:"pointer", fontFamily:"inherit" }}>{x[0]}</button>;
        })}
      </div>
      {r ? <div>
        <Row label="Position value" value={inr(r.value)}/>
        <Row label="Margin needed" value={inr(r.margin)} bold={true}/>
        <Row label="Leverage" value={r.leverage + "x"}/>
        {r.shortfall != null ? <Row label="Shortfall" value={inr(r.shortfall)} color={r.shortfall > 0 ? c.down : c.up}/> : null}
        {r.maxQty != null ? <Row label="Max quantity with your funds" value={r.maxQty.toLocaleString("en-IN")} last={true}/> : null}
      </div> : <div style={{ fontSize:12, color:c.text3 }}>Enter price, quantity and margin % to see the funds needed.</div>}
      <div style={{ fontSize:10, color:c.text3, marginTop:8, lineHeight:1.5 }}>Intraday equity needs at least 20% for most stocks under SEBI&#39;s peak-margin rules, more for some. For F&amp;O, enter the SPAN + exposure % from your broker&#39;s margin page.</div>
    </Panel>
  );
}

var TABS = [["size", "Position Size"], ["brokerage", "Brokerage"], ["margin", "Margin"]];

export default function TradingCalculators(props){
  var c = useTheme().c;
  var wide = useResponsive().winW >= 1024;
  var [tab, setTab] = useState(props.initial || "size");
  if(wide){
    return (
      <div data-testid="trading-calculators" style={{ display:"grid", gridTemplateColumns:"repeat(3, minmax(0, 1fr))", gap:12, padding:"12px 0", alignItems:"start" }}>
        <PositionSizeCalc/><BrokerageCalc/><MarginCalc/>
      </div>
    );
  }
  return (
    <div data-testid="trading-calculators" style={{ padding:"10px 10px 90px" }}>
      <div role="tablist" style={{ display:"flex", gap:6, marginBottom:10 }}>
        {TABS.map(function(t){
          var on = tab == t[0];
          return <button key={t[0]} role="tab" aria-selected={on} onClick={function(){ setTab(t[0]); }}
            style={{ flex:1, background:on ? c.blueSoft : "none", color:on ? c.blue : c.text2, border:"1px solid " + (on ? c.blue : c.border), borderRadius:8, padding:"8px 4px", fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>{t[1]}</button>;
        })}
      </div>
      {tab == "size" ? <PositionSizeCalc/> : null}
      {tab == "brokerage" ? <BrokerageCalc/> : null}
      {tab == "margin" ? <MarginCalc/> : null}
    </div>
  );
}
