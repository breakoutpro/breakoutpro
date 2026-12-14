import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";

// BreakoutPro - smartwatch/BotServerCard.jsx
// "Background alerts" card on the Smart Watchlist screen. Shows what the SERVER says: whether
// background alerts are set up, on for this phone, the plan, and WhatsApp linking. The bot hook
// (useBotServer) does the calls; this file only draws.
// Rules: no backtick, no triple-equals, ASCII only.

function Btn(props){
  var c = useTheme().c;
  var main = props.main;
  return <button onClick={props.onClick} disabled={props.disabled}
    style={{ flex:props.flex || 1, background:main ? c.blue : "transparent", border:"1px solid " + (main ? c.blue : c.border), borderRadius:10, padding:"11px", color:main ? "#FFFFFF" : c.text1, fontWeight:800, fontSize:12, cursor:props.disabled ? "default" : "pointer", fontFamily:"inherit", opacity:props.disabled ? 0.55 : 1 }}>{props.children}</button>;
}

function Note(props){
  var c = useTheme().c;
  if(!props.msg) return null;
  var col = props.msg.kind == "ok" ? c.up : (props.msg.kind == "error" ? c.down : "#D4AF37");
  return <div style={{ fontSize:12, color:col, fontWeight:700, marginTop:10 }}>{props.msg.text}</div>;
}

function WhatsAppPart(props){
  var c = useTheme().c;
  var bot = props.bot, wa = (bot.data && bot.data.whatsapp) || {};
  var [phone, setPhone] = useState("");
  var [code, setCode] = useState("");
  var [sent, setSent] = useState(false);
  var input = { flex:1, minWidth:0, background:c.bg, border:"1px solid " + c.border, borderRadius:10, padding:"10px", color:c.text1, fontSize:14, fontFamily:"inherit", outline:"none" };
  var head = <div style={{ fontSize:12, fontWeight:900, color:c.text1, margin:"14px 0 6px" }}>WhatsApp alerts</div>;
  if(!wa.configured) return <div>{head}<div style={{ fontSize:11, color:c.text2 }}>Coming soon. WhatsApp alerts start once Breakout Pro's WhatsApp business number is set up.</div></div>;
  if(wa.needsPro) return <div>{head}<div style={{ fontSize:11, color:c.text2 }}>WhatsApp alerts are part of Breakout Pro.</div><div style={{ marginTop:8 }}><Btn main onClick={props.onPlans}>See Pro plans</Btn></div></div>;
  if(wa.linked) return <div>{head}
    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
      <div style={{ flex:1, fontSize:12, color:wa.on ? c.up : c.text2, fontWeight:800 }}>{wa.on ? "On" : "Paused"} for {wa.phone}</div>
      <Btn flex="0 0 auto" onClick={function(){ bot.waSet(!wa.on); }}>{wa.on ? "Pause" : "Turn on"}</Btn>
      <Btn flex="0 0 auto" onClick={function(){ bot.waSet(null); }}>Remove</Btn>
    </div></div>;
  return <div>{head}
    <div style={{ display:"flex", gap:8 }}>
      <input value={phone} onChange={function(e){ setPhone(e.target.value.replace(/[^0-9+ ]/g, "")); }} placeholder="10-digit mobile number" inputMode="tel" style={input}/>
      <Btn flex="0 0 auto" disabled={bot.busy == "wa" || phone.replace(/[^0-9]/g, "").length < 10} onClick={function(){ bot.waStart(phone).then(function(r){ if(r.ok) setSent(true); }); }}>Send code</Btn>
    </div>
    {sent ? <div style={{ display:"flex", gap:8, marginTop:8 }}>
      <input value={code} onChange={function(e){ setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6)); }} placeholder="6-digit code" inputMode="numeric" style={input}/>
      <Btn flex="0 0 auto" main disabled={bot.busy == "wa" || code.length != 6} onClick={function(){ bot.waVerify(code); }}>Verify</Btn>
    </div> : null}
  </div>;
}

export default function BotServerCard(props){
  var c = useTheme().c;
  var bot = props.bot;
  var [invite, setInvite] = useState("");
  var card = { background:c.card, border:"1px solid " + c.border, borderRadius:14, padding:"14px", marginBottom:12 };
  var h = { fontSize:13, fontWeight:900, color:c.text1, marginBottom:6 };
  var sub = { fontSize:11, color:c.text2, lineHeight:1.5 };

  if(bot.phase == "loading") return <div style={card}><div style={h}>Background alerts</div><div style={sub}>Checking...</div></div>;
  if(bot.phase == "error") return <div style={card}><div style={h}>Background alerts</div><div style={sub}>Could not reach the alert server. Try again in a minute.</div></div>;
  if(bot.phase == "unconfigured") return <div style={card}><div style={h}>Background alerts</div><div style={sub}>Alerts when the app is closed are being set up. Until then the bot below works while Breakout Pro is open.</div></div>;

  var b = (bot.data && bot.data.bot) || {};
  var plan = (bot.data && bot.data.plan) || {};
  var on = bot.active && b.on != false;
  var needInvite = !bot.data && !props.loggedIn;

  return (
    <div style={card}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <div style={h}>Background alerts</div>
        <div style={{ fontSize:11, fontWeight:900, color:on ? c.up : c.text3 }}>{on ? "ON" : "OFF"}</div>
      </div>
      <div style={sub}>{on
        ? "The server checks your stocks every 5 minutes in market hours and sends a phone notification even when Breakout Pro is closed. Voice speaks when the app is open."
        : "Get candle and breakout alerts on this phone even when Breakout Pro is closed."}</div>
      {on && plan.until ? <div style={Object.assign({}, sub, { marginTop:4 })}>Pro until {new Date(plan.until).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" })}</div> : null}

      {on ? <div>
        <div onClick={function(){ bot.setOnlyZones(b.onlyNearZones == false); }} role="switch" aria-checked={b.onlyNearZones != false}
          style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 0", borderBottom:"1px solid " + c.border, cursor:"pointer", marginTop:6 }}>
          <div><div style={{ fontSize:13, fontWeight:800, color:c.text1 }}>Only important alerts</div><div style={sub}>Candle patterns only when they form near a support or resistance zone</div></div>
          <div style={{ width:42, height:24, borderRadius:24, background:b.onlyNearZones != false ? c.blue : c.border, position:"relative", flexShrink:0 }}>
            <div style={{ position:"absolute", top:3, left:b.onlyNearZones != false ? 21 : 3, width:18, height:18, borderRadius:18, background:"#FFFFFF" }}/>
          </div>
        </div>
        <div style={{ display:"flex", gap:8, marginTop:12 }}>
          <Btn onClick={bot.sendTest} disabled={bot.busy == "test"}>Send test notification</Btn>
          <Btn onClick={bot.disable} disabled={bot.busy == "disable"}>Turn off</Btn>
        </div>
        <WhatsAppPart bot={bot} onPlans={props.onPlans}/>
      </div> : <div style={{ marginTop:12 }}>
        {needInvite ? <input value={invite} onChange={function(e){ setInvite(e.target.value); }} placeholder="Invite code (only if asked)"
          style={{ width:"100%", boxSizing:"border-box", marginBottom:8, background:c.bg, border:"1px solid " + c.border, borderRadius:10, padding:"10px", color:c.text1, fontSize:14, fontFamily:"inherit", outline:"none" }}/> : null}
        <Btn main onClick={function(){ bot.enable(invite.trim() || null); }} disabled={bot.busy == "enable"}>{bot.busy == "enable" ? "Turning on..." : "Turn on background alerts"}</Btn>
      </div>}
      <Note msg={bot.msg}/>
    </div>
  );
}
