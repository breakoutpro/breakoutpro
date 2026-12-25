import { useTheme } from "../../theme/ThemeProvider";
import { useLang, setLang, englishOnly } from "../../i18n/translations";
import { useSmartWatch, activeSmart, FREE_LIMIT } from "../../hooks/useSmartWatch";
import { hubText } from "./homeHubLang";
import { HubCard, MONO } from "./HomeUi";

// BreakoutPro - home/HomeVoiceCopilot.jsx
// Card 3 of the Market Intelligence Home: "24x7 Voice Co-Pilot & Smart
// Watchlist Bot". Traders turn on voice alerts for their watchlist stocks
// and keep trading on their broker app. Shows the voice language (Telugu,
// Hindi, English; alerts speak in the app language, so a chip switches it),
// the stocks the bot watches (2 free, Pro unlimited) and two actions:
//   Activate Voice Alerts -> Smart Watchlist Bot screen. Signed out, the app
//     opens the login modal first ("smartwatch" is a login tab) and then
//     continues to the bot.
//   Upgrade to Pro -> subscription screen (also asks a visitor to log in).
// Alerts come only from real completed candles; nothing here is simulated.
// props: setTab, user, isPrem
// Rules: no backtick, no triple-equals, ASCII only.

var VOICE_LANGS = [
  { code:"te", label:"\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41" },
  { code:"hi", label:"\u0939\u093f\u0928\u094d\u0926\u0940" },
  { code:"en", label:"English" }
];
// Dec 25 (his ask): English only.
VOICE_LANGS = englishOnly(VOICE_LANGS);

export default function HomeVoiceCopilot(props){
  var c = useTheme().c;
  var lang = useLang();
  var tx = hubText(lang);
  var go = props.setTab || function(){};
  var signedIn = !!props.user;
  var pro = !!props.isPrem;
  var list = useSmartWatch();
  var active = activeSmart(list, pro);
  var count = signedIn ? list.length : 0;

  var right = <span style={{fontSize:11,fontWeight:900,color:pro ? c.gold || "#D4AF37" : c.text2,border:"1px solid "+(pro ? (c.gold || "#D4AF37") : c.border),borderRadius:3,padding:"1px 6px",whiteSpace:"nowrap",fontFamily:MONO}}>{pro ? "PRO" : count + " / " + FREE_LIMIT + " " + tx.free}</span>;

  return (
    <HubCard testid="home-voice-copilot" code="BOT" title={tx.copilotTitle} sub={tx.copilotSub} accent={c.warn} right={right}>
      <div>
        <div style={{fontSize:11,fontWeight:800,letterSpacing:0.4,color:c.text3,marginBottom:4}}>{tx.voiceLang}</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {VOICE_LANGS.map(function(l){
            var on = lang == l.code;
            return <button key={l.code} type="button" aria-pressed={on} onClick={function(){ setLang(l.code); }}
              style={{background:on ? c.blue : "none",border:"1px solid "+(on ? c.blue : c.border),borderRadius:3,padding:"3px 10px",fontSize:12,fontWeight:800,color:on ? "#FFFFFF" : c.text1,cursor:"pointer",fontFamily:"inherit"}}>{l.label}</button>;
          })}
        </div>
      </div>
      <div>
        <div style={{fontSize:11,fontWeight:800,letterSpacing:0.4,color:c.text3,marginBottom:4}}>{tx.watching}</div>
        {signedIn && list.length ? (
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {list.slice(0, 6).map(function(s){
              var on = active.indexOf(s) >= 0;
              return <span key={s} style={{fontSize:11,fontWeight:800,color:on ? c.up : c.text3,border:"1px solid "+(on ? c.up : c.border),borderRadius:3,padding:"1px 6px",fontFamily:MONO}}>{s}</span>;
            })}
          </div>
        ) : <div style={{fontSize:12,color:c.text2}}>{tx.noneWatch}</div>}
      </div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:"auto"}}>
        <button type="button" onClick={function(){ go("smartwatch"); }}
          style={{flex:"1 1 160px",background:c.blue,border:"none",borderRadius:4,color:"#FFFFFF",fontSize:12,fontWeight:800,padding:"7px 10px",cursor:"pointer",fontFamily:"inherit"}}>
          {!signedIn ? tx.login : (list.length ? tx.manage : tx.activate)}
        </button>
        {!pro ? (
          <button type="button" onClick={function(){ go("sub"); }}
            style={{flex:"0 1 auto",background:"none",border:"1px solid "+(c.gold || "#D4AF37"),borderRadius:4,color:c.gold || "#D4AF37",fontSize:12,fontWeight:800,padding:"7px 10px",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>{tx.upgrade}</button>
        ) : null}
      </div>
      <div style={{fontSize:11,color:c.text3}}>{pro ? tx.pro + ". " : ""}{tx.scanHours}</div>
    </HubCard>
  );
}
