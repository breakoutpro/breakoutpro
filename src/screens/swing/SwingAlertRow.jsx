import { useTheme } from "../../theme/ThemeProvider";
import { useBotServer } from "../../alerts/botClient";

// BreakoutPro - swing/SwingAlertRow.jsx
// One line on the Swing screen: switch phone alerts for this list on or off. The alert itself is
// sent by the background alert check (api/_lib/alertRunner.js) when a stock joins the list.
// Free plan: ranks 1-2; Pro: all 10. Needs background alerts on for this phone.
// props: isPrem, go(tab)
// Rules: no backtick, no triple-equals, ASCII only.

export default function SwingAlertRow(props){
  var c = useTheme().c;
  var bot = useBotServer();
  if(bot.phase == "loading" || bot.phase == "error") return null;
  var row = { display:"flex", alignItems:"center", gap:10, padding:"8px 10px", margin:"0 0 10px", border:"1px solid " + c.border, borderRadius:8, background:c.card };
  var txt = { flex:1, fontSize:12.5, color:c.text1, fontWeight:700 };
  var sub = { fontSize:11, color:c.text3, fontWeight:500, marginTop:2 };
  if(bot.phase == "unconfigured") return null;
  if(!bot.active) return (
    <div data-testid="swing-alert-row" style={row}>
      <div style={txt}>Phone alert when a stock joins this list<div style={sub}>Turn on background alerts first, then switch this on.</div></div>
      <button type="button" onClick={function(){ props.go("smartwatch"); }} style={{ background:c.blue, color:"#FFFFFF", border:"none", borderRadius:8, padding:"8px 12px", fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>Turn on</button>
    </div>
  );
  var on = !!(bot.data && bot.data.bot && bot.data.bot.swing);
  var pro = !!props.isPrem || !!(bot.data && bot.data.plan && bot.data.plan.pro);
  return (
    <div data-testid="swing-alert-row" onClick={function(){ bot.setSwing(!on); }} role="switch" aria-checked={on} style={Object.assign({}, row, { cursor:"pointer" })}>
      <div style={txt}>Phone alert when a stock joins this list<div style={sub}>{pro ? "All 10 ranks" : "Free plan: ranks 1-2. Pro: all 10."} Checked every few minutes from 9:45 AM.</div></div>
      <div style={{ width:42, height:24, borderRadius:24, background:on ? c.blue : c.border, position:"relative", flexShrink:0 }}>
        <div style={{ position:"absolute", top:3, left:on ? 21 : 3, width:18, height:18, borderRadius:18, background:"#FFFFFF" }}/>
      </div>
    </div>
  );
}
