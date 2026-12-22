import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useStockSearch } from "../market/instruments";
import { speak as engineSpeak } from "../alerts/voiceEngine.js";
import { useSmartWatch, addSmart, removeSmart, activeSmart, FREE_LIMIT, loadTfMap, tfOf, setSmartTf } from "../hooks/useSmartWatch";
import { loadBotSettings, saveBotSettings, useBotLog, requestBotNotifications } from "../hooks/useMarketBackgroundRun";
import { BOT_TIMEFRAMES } from "../alerts/candleBot";
import UpgradeModal from "../components/UpgradeModal";
import BotServerCard from "./smartwatch/BotServerCard";
import { useBotServer } from "../alerts/botClient";
import { BOT_TFS } from "../alerts/botPlan";

// BreakoutPro - SmartWatchlist.jsx
// Smart Watchlist Bot: stocks the AI Candle and Voice Alert Bot monitors in market hours.
// Free plan: FREE_LIMIT stocks; adding one more opens the Upgrade to Breakout Pro sheet
// (UI only, no payment here). Alerts come only from real completed candles.
// Rules: no backtick, no triple-equals, ASCII only.

function Toggle(props){
  var c = useTheme().c;
  return (
    <div onClick={function(){ props.onChange(!props.on); }} role="switch" aria-checked={props.on}
      style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 0", borderBottom:"1px solid " + c.border, cursor:"pointer" }}>
      <div><div style={{ fontSize:13, fontWeight:800, color:c.text1 }}>{props.label}</div>{props.sub ? <div style={{ fontSize:11, color:c.text2, marginTop:2 }}>{props.sub}</div> : null}</div>
      <div style={{ width:42, height:24, borderRadius:24, background:props.on ? c.blue : c.border, position:"relative", flexShrink:0 }}>
        <div style={{ position:"absolute", top:3, left:props.on ? 21 : 3, width:18, height:18, borderRadius:18, background:"#FFFFFF" }}/>
      </div>
    </div>
  );
}

function sessionText(s){
  if(s == "OPEN") return "Market open: scanning every minute";
  if(s == "PRE_OPEN") return "Pre-open: scanning starts at 9:15 AM";
  if(s == "WEEKEND" || s == "HOLIDAY") return "Market closed today: bot is resting";
  return "Market closed: bot scans 9:15 AM to 3:30 PM IST";
}

export default function SmartWatchlist(props){
  var c = useTheme().c;
  var list = useSmartWatch();
  var log = useBotLog();
  var [q, setQ] = useState("");
  var [settings, setSettings] = useState(loadBotSettings);
  var [modal, setModal] = useState(null);
  var [perm, setPerm] = useState(function(){ try{ return typeof Notification == "undefined" ? "unsupported" : Notification.permission; }catch(e){ return "unsupported"; } });
  var bot = useBotServer();
  var serverPro = !!(bot.data && bot.data.plan && bot.data.plan.pro);
  var pro = !!props.isPrem || serverPro;
  var tfMap = loadTfMap();
  var active = activeSmart(list, pro);
  var st = props.status || {};
  var hits = useStockSearch(q, 6).hits.filter(function(h){ return !h.index; });
  var typed = q.trim().toUpperCase();

  function set(k, v){ var n = Object.assign({}, settings); n[k] = v; setSettings(n); saveBotSettings(n); }
  function toggleTf(m){
    var tfs = settings.tfs.indexOf(m) >= 0 ? settings.tfs.filter(function(x){ return x != m; }) : settings.tfs.concat([m]).sort(function(a, b){ return a - b; });
    set("tfs", tfs);
  }
  function add(sym){
    var r = addSmart(sym, pro);
    if(r.ok) setQ("");
    else if(r.reason == "limit") setModal(sym);
  }
  function askPerm(){ requestBotNotifications().then(function(p){ setPerm(p); }); }
  function testVoice(){
    engineSpeak("Breakout Pro voice alerts are on. NIFTY 5-minute Doji formed. This is a test.", "en");
  }

  var card = { background:c.card, border:"1px solid " + c.border, borderRadius:14, padding:"14px", marginBottom:12 };
  var h = { fontSize:13, fontWeight:900, color:c.text1, marginBottom:8 };

  return (
    <div style={{ background:c.bg, minHeight:"100vh", padding:"12px 12px 90px", color:c.text1 }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
        <button onClick={props.onBack} aria-label="Back" style={{ background:c.card, border:"1px solid " + c.border, borderRadius:10, width:36, height:36, color:c.text1, fontSize:18, cursor:"pointer" }}>&#8249;</button>
        <div>
          <div style={{ fontSize:11, color:c.blue, fontWeight:900, letterSpacing:1 }}>AI CANDLE &amp; VOICE ALERT BOT</div>
          <div style={{ fontSize:18, fontWeight:900 }}>Smart Watchlist</div>
        </div>
      </div>

      <div style={Object.assign({}, card, { display:"flex", alignItems:"center", gap:10 })}>
        <div style={{ width:10, height:10, borderRadius:10, background:st.session == "OPEN" && settings.enabled ? c.up : c.text3, flexShrink:0 }}/>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:13, fontWeight:800 }}>{settings.enabled ? sessionText(st.session) : "Bot is off"}</div>
          <div style={{ fontSize:11, color:c.text2, marginTop:2 }}>{st.lastScan ? "Last scan " + new Date(st.lastScan).toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" }) : "No scan yet in this session"} &bull; watching {(st.symbols || []).join(", ") || "nothing yet"}</div>
        </div>
      </div>

      <div style={card}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
          <div style={h}>Your bot stocks</div>
          <div style={{ fontSize:11, fontWeight:900, color:pro ? "#D4AF37" : c.text2 }}>{pro ? "PRO: unlimited" : list.length + " / " + FREE_LIMIT + " free"}</div>
        </div>
        {list.length ? list.map(function(s){
          var on = active.indexOf(s) >= 0;
          return <div key={s} style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 0", borderBottom:"1px solid " + c.border }}>
            <div onClick={function(){ if(props.onStock) props.onStock(s); }} style={{ flex:1, cursor:"pointer" }}>
              <div style={{ fontSize:14, fontWeight:900 }}>{s}</div>
              <div style={{ fontSize:11, color:on ? c.up : c.text3 }}>{on ? "Monitored by the bot \u2022 tap for Range Intelligence" : "Paused: free plan watches " + FREE_LIMIT}</div>
              {on ? <div style={{ display:"flex", gap:4, marginTop:6 }}>
                {BOT_TFS.map(function(tf){
                  var sel = tfOf(s, tfMap) == tf;
                  return <button key={tf} onClick={function(e){ e.stopPropagation(); setSmartTf(s, tf); }} aria-pressed={sel}
                    style={{ background:sel ? c.blue : "transparent", border:"1px solid " + (sel ? c.blue : c.border), borderRadius:14, padding:"3px 9px", color:sel ? "#FFFFFF" : c.text2, fontWeight:800, fontSize:11, cursor:"pointer", fontFamily:"inherit" }}>{tf}</button>;
                })}
              </div> : null}
            </div>
            <button onClick={function(){ removeSmart(s); }} style={{ background:"none", border:"1px solid " + c.border, borderRadius:8, padding:"6px 10px", color:c.text2, fontSize:12, cursor:"pointer", fontFamily:"inherit" }}>Remove</button>
          </div>;
        }) : <div style={{ fontSize:12, color:c.text2, padding:"4px 0 8px" }}>No stocks yet. Add up to {FREE_LIMIT} free.</div>}
        <input value={q} onChange={function(e){ setQ(e.target.value); }} placeholder="Add a stock, e.g. RELIANCE"
          style={{ width:"100%", boxSizing:"border-box", marginTop:10, background:c.bg, border:"1px solid " + c.border, borderRadius:10, padding:"11px", color:c.text1, fontSize:14, fontFamily:"inherit", outline:"none" }}/>
        {hits.map(function(s){
          return <div key={s.sym} onClick={function(){ add(s.sym); }} style={{ padding:"9px 4px", borderBottom:"1px solid " + c.border, cursor:"pointer", fontSize:13 }}>
            <b>{s.sym}</b> <span style={{ color:c.text2 }}>{s.name}</span> <span style={{ color:c.blue, float:"right", fontWeight:800 }}>+ Add</span>
          </div>;
        })}
        {typed && /^[A-Z0-9&-]{2,20}$/.test(typed) && !hits.length ? <div onClick={function(){ add(typed); }} style={{ padding:"9px 4px", color:c.blue, fontWeight:800, cursor:"pointer" }}>+ Add {typed}</div> : null}
      </div>

      <BotServerCard bot={bot} loggedIn={!!props.loggedIn} onPlans={function(){ if(props.setTab) props.setTab("sub"); }}/>

      <div style={card}>
        <div style={h}>Alert settings</div>
        <Toggle label="AI Alert Bot" sub="Scan real candles every minute in market hours" on={settings.enabled} onChange={function(v){ set("enabled", v); }}/>
        <Toggle label="Voice alerts" sub="Speaks the alert, e.g. NIFTY 5-minute Doji formed" on={settings.voice} onChange={function(v){ set("voice", v); }}/>
        <Toggle label="Push notifications" sub="Shows in the phone's notification bar" on={settings.push} onChange={function(v){ set("push", v); }}/>
        <Toggle label="Also watch NIFTY and BANK NIFTY" sub="Index alerts do not use your free stock slots" on={settings.indices} onChange={function(v){ set("indices", v); }}/>
        <div style={{ fontSize:12, fontWeight:800, color:c.text2, margin:"12px 0 8px" }}>{bot.active ? "In-app scan timeframes (used only when background alerts are off)" : "In-app scan timeframes"}</div>
        <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
          {BOT_TIMEFRAMES.map(function(m){
            var on = settings.tfs.indexOf(m) >= 0;
            return <button key={m} onClick={function(){ toggleTf(m); }} style={{ background:on ? c.blue : "transparent", border:"1px solid " + (on ? c.blue : c.border), borderRadius:20, padding:"7px 14px", color:on ? "#FFFFFF" : c.text2, fontWeight:800, fontSize:12, cursor:"pointer", fontFamily:"inherit" }}>{m}m</button>;
          })}
        </div>
        <div style={{ display:"flex", gap:8, marginTop:14 }}>
          {perm != "granted" ? <button onClick={askPerm} disabled={perm == "denied" || perm == "unsupported"} style={{ flex:1, background:c.blue, border:"none", borderRadius:10, padding:"11px", color:"#FFFFFF", fontWeight:800, fontSize:12, cursor:"pointer", fontFamily:"inherit", opacity:perm == "denied" || perm == "unsupported" ? 0.5 : 1 }}>{perm == "denied" ? "Notifications blocked in browser" : (perm == "unsupported" ? "Notifications not supported" : "Allow notifications")}</button>
            : <div style={{ flex:1, fontSize:12, color:c.up, fontWeight:800, alignSelf:"center" }}>&#10003; Notifications allowed</div>}
          <button onClick={testVoice} style={{ flex:1, background:"transparent", border:"1px solid " + c.border, borderRadius:10, padding:"11px", color:c.text1, fontWeight:800, fontSize:12, cursor:"pointer", fontFamily:"inherit" }}>Test voice</button>
        </div>
      </div>

      <div style={card}>
        <div style={h}>Recent bot alerts</div>
        {log.length ? log.slice(0, 15).map(function(a, i){
          var col = a.direction == "up" ? c.up : (a.direction == "down" ? c.down : c.text2);
          return <div key={i} style={{ display:"flex", gap:8, padding:"8px 0", borderBottom:"1px solid " + c.border }}>
            <div style={{ width:4, borderRadius:4, background:col }}/>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13, fontWeight:800 }}>{a.text}</div>
              <div style={{ fontSize:10, color:c.text2 }}>{a.server ? <span>Server alert {a.tf} &bull; {new Date(a.at).toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" })}</span> : <span>Candle closed {new Date(a.barTime + a.tf * 60000).toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" })} &bull; alerted {new Date(a.at).toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" })}</span>}</div>
            </div>
          </div>;
        }) : <div style={{ fontSize:12, color:c.text2 }}>No alerts yet. Alerts appear here when a real candle pattern or breakout forms in market hours.</div>}
      </div>

      <div style={Object.assign({}, card, { background:"rgba(212,175,55,0.06)", border:"1px solid rgba(212,175,55,0.3)" })}>
        <div style={Object.assign({}, h, { color:"#D4AF37" })}>How background alerts work</div>
        <div style={{ fontSize:12, color:c.text2, lineHeight:1.6 }}>
          With background alerts on, the Breakout Pro server checks each stock on the timeframe you picked (5m, 15m, 1H or 1D) every few minutes in market hours, and sends a phone notification even when the app is closed, for example "TCS 5m Doji near support zone". Voice speaks the alert while Breakout Pro is open. With background alerts off, the bot scans only while the app is open. Each alert shows the time of the candle it is based on. Educational only, not a trade signal.
        </div>
      </div>

      <UpgradeModal open={!!modal} symbol={modal} onClose={function(){ setModal(null); }} onPlans={function(){ setModal(null); if(props.setTab) props.setTab("sub"); }}/>
    </div>
  );
}
