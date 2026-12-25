import { offeredLanguages, LANGUAGE_PREMIUM_GATE, setLang, hasAccess, useLang, t } from "../i18n/translations";

import { useTheme } from "../theme/ThemeProvider";
// BreakoutPro - LanguageSelector.jsx
// Premium language picker. Free: English. Others gated behind trial/premium/admin.
// Applies the choice instantly: the language store notifies every screen, so
// nothing reloads and no screen state is lost.
// Rules: no backtick, no triple-equals, ASCII only.

var CARD="#1B2230",CARD2="#202838",BD="#2A3447";
var BLUE="#3B82F6",UP="#22C55E";
var T1="#FFFFFF",T2="#A0A7B4",T3="#5B6472";

// Admin and premium users unlock all languages.
function isPremium(){ return hasAccess(); }

export default function LanguageSelector(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  BD=theme.c.border;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BLUE = theme.c.blue, CARD = theme.c.card, BLUE=theme.c.blue, T2 = theme.c.text2, T3 = theme.c.text3; T1=theme.c.text1; UP=theme.c.up;

  var cur=useLang();
  var prem=isPremium();
  var gateOn=LANGUAGE_PREMIUM_GATE; // beta: gate off -> no FREE/PRO/lock badges, no upsell

  function choose(l){
    if(!l.free && !prem){
      // gated - send to subscription
      if(props.onUpgrade) props.onUpgrade();
      return;
    }
    setLang(l.code);
    if(props.onChange) props.onChange(l.code);
  }

  return (
    <div onClick={props.onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:200,display:"flex",alignItems:"flex-end"}}>
      <div onClick={function(e){e.stopPropagation();}} style={{background:theme.c.card2,borderTop:"1px solid "+BD,borderRadius:"18px 18px 0 0",width:"100%",maxHeight:"80vh",overflowY:"auto",padding:"16px 16px 32px"}}>
        <div style={{width:36,height:4,background:"#2A3441",borderRadius:2,margin:"0 auto 16px"}}></div>
        <div style={{fontSize:18,fontWeight:900,color:T1,marginBottom:4}}>{t("lang.choose")}</div>
        <div style={{fontSize:12,color:T2,marginBottom:16}}>{(prem||!gateOn)?t("lang.all_unlocked"):t("lang.english_free")}</div>

        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
          {offeredLanguages().map(function(l){
            var active=cur==l.code;
            var locked=!l.free && !prem;
            return (
              <button key={l.code} aria-pressed={active} onClick={function(){choose(l);}} style={{background:active?"rgba(59,130,246,0.12)":CARD,border:"1px solid "+(active?BLUE:BD),borderRadius:12,padding:"12px 12px",cursor:"pointer",textAlign:"left",fontFamily:"inherit",position:"relative"}}>
                <div style={{fontSize:14,fontWeight:800,color:active?BLUE:T1}}>{l.native}</div>
                <div style={{fontSize:12,color:T3,marginTop:4}}>{l.name}</div>
                {!gateOn?null:l.free?
                  <span style={{position:"absolute",top:10,right:10,fontSize:12,fontWeight:800,color:UP,background:"rgba(34,197,94,0.1)",padding:"4px 8px",borderRadius:4}}>{t("lang.free")}</span>
                  :(locked?
                    <span style={{position:"absolute",top:10,right:10,fontSize:12}} dangerouslySetInnerHTML={{__html:"&#128274;"}}/>
                    :<span style={{position:"absolute",top:10,right:10,fontSize:12,fontWeight:800,color:BLUE,background:"rgba(37,99,235,0.1)",padding:"4px 8px",borderRadius:4}}>PRO</span>
                  )
                }
              </button>
            );
          })}
        </div>

        {(!prem && gateOn)?(
          <button onClick={function(){if(props.onUpgrade)props.onUpgrade();}} style={{width:"100%",background:BLUE,border:"none",borderRadius:12,padding:"12px 24px",marginTop:16,color:"#000",fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>{t("lang.unlock")}</button>
        ):null}
        <div style={{fontSize:12,color:T3,marginTop:16,lineHeight:1.6}}>{t("lang.note")}</div>
      </div>
    </div>
  );
}
