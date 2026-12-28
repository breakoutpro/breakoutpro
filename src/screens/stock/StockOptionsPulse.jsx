import { useTheme } from "../../theme/ThemeProvider";
import { useOptionChainSnapshot } from "../../hooks/useOptionChainSnapshot";
import { NUM } from "../../theme/numeric";
import { optionsPulseCells } from "./stockPulseModel.js";
import { useCalendar } from "../home/hooks/useHomeFeeds.js";
import { stockExpiryLine, holidayDates, istToday } from "../../market/expiryBadge.js";

// BreakoutPro - screens/stock/StockOptionsPulse.jsx
// Live Options Pulse strip for the open stock or index (Dec 21, his ask, Sensibull style):
// Max Pain, PCR (OI), Support = strike with the highest Put OI, Resistance = strike with the
// highest Call OI, for the nearest expiry. Same option chain backend as the OI Chain screen
// (Dhan); a stock outside F&O, or a chain that does not load, says so instead of a number.
// Market closed: the last real reading saved on this device is shown, marked "Last session".
// Dec 28 (his ask): on top, the option chain's expiry in words - "RELIANCE Expiry: 25 Jan, Monday,
// 28 days left" (orange on the day). The date is the chain's own expiry (the exchange contract
// list); a weekend / NSE holiday moves it back a trading day (market/expiryBadge.js). No chain ->
// no line. Home shows index expiries only.
// props: sym (underlying, e.g. "RELIANCE", "NIFTY")
// Rules: no backtick, no triple-equals, ASCII only.

export default function StockOptionsPulse(props){
  var c = useTheme().c;
  var snap = useOptionChainSnapshot(props.sym);
  var cells = optionsPulseCells(snap.state == "ok" ? snap.summary : null);
  var s = snap.summary;
  var cal = useCalendar();
  var exLine = snap.state == "ok" && s && s.expiry ? stockExpiryLine(props.sym, String(s.expiry), istToday(), holidayDates(cal)) : null;
  var foot = snap.state == "loading" ? "Loading option chain..."
    : (snap.state != "ok" ? (snap.message || "Option chain unavailable right now.")
    : ((s && s.expiry ? "Expiry " + s.expiry + " | " : "") + (snap.lastSession ? "Last session | " : "") + "Option chain OI | Data only, not advice"));
  return (
    <div data-testid="stock-options-pulse" style={{ background:c.card, border:"1px solid " + c.border, borderLeft:"2px solid " + c.blue, borderRadius:10, padding:"8px 10px", marginBottom:12, minWidth:0 }}>
      <div style={{ fontSize:11, fontWeight:900, letterSpacing:0.6, color:c.text2, marginBottom:exLine ? 3 : 6 }}>OPTIONS PULSE <span style={{ color:c.blue }}>{props.sym}</span></div>
      {exLine ? <div data-testid="stock-expiry-line" style={{ fontSize:13, fontWeight:800, color:exLine.today ? c.warn : c.text1, marginBottom:6 }}>{exLine.text}</div> : null}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(92px, 1fr))", gap:6 }}>
        {cells.map(function(x){
          return (
            <div key={x.id} data-testid="options-pulse-cell" style={{ background:c.bg, border:"1px solid " + c.border, borderRadius:8, padding:"6px 8px", minWidth:0 }}>
              <div style={{ fontSize:10, fontWeight:800, color:c.text3, letterSpacing:0.4 }}>{x.label}</div>
              <div style={{ ...NUM, color:x.value != null ? (x.tone == "up" ? c.up : (x.tone == "down" ? c.down : c.text1)) : c.text3, marginTop:2 }}>{x.value != null ? x.value : "Data unavailable"}</div>
              <div style={{ fontSize:10, color:c.text3, marginTop:1 }}>{x.sub}</div>
            </div>
          );
        })}
      </div>
      <div style={{ fontSize:10, color:c.text3, marginTop:6 }}>{foot}</div>
    </div>
  );
}
