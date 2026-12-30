import { useState, useEffect, useRef } from "react";
import { LANGUAGES, setLang, useLang } from "../i18n/translations";
import { whenVoicesReady, voiceSupported, voiceLangs } from "../alerts/voiceEngine.js";
import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - components/LangPicker.jsx
// Dec 30 (his ask): one language picker in the header for the whole app. The choice is saved
// (bp_lang) and every screen and the Listen voice follow it. Only languages that this phone or
// browser has a voice for are listed (English always), so Listen never goes silent.
// Rules: no backtick, no triple-equals, ASCII only.

export function pickerLanguages(have, cur, supported){
  return LANGUAGES.filter(function(l){ return l.code == "en" || l.code == cur || (supported && have && have[l.code]); });
}

export default function LangPicker(props){
  var c = useTheme().c;
  var cur = useLang();
  var [open, setOpen] = useState(false);
  var [have, setHave] = useState({});
  var box = useRef(null);
  var supported = voiceSupported();
  useEffect(function(){
    var alive = true;
    var load = function(){ whenVoicesReady().then(function(vs){ if(alive) setHave(voiceLangs(vs)); }); };
    load();
    try{ if(supported) window.speechSynthesis.addEventListener("voiceschanged", load); }catch(e){}
    return function(){ alive = false; try{ window.speechSynthesis.removeEventListener("voiceschanged", load); }catch(e){} };
  }, []);
  useEffect(function(){
    if(!open) return;
    var off = function(e){ if(box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", off);
    document.addEventListener("touchstart", off);
    return function(){ document.removeEventListener("mousedown", off); document.removeEventListener("touchstart", off); };
  }, [open]);
  var list = pickerLanguages(have, cur, supported);
  var me = LANGUAGES.filter(function(l){ return l.code == cur; })[0] || LANGUAGES[0];
  var col = props.color || c.text1;
  return (
    <div ref={box} style={{position:"relative",flexShrink:0}}>
      <button type="button" data-testid="lang-picker" aria-label="Language" title="Language" onClick={function(){ setOpen(!open); }}
        style={{height:props.height || 30,maxWidth:96,display:"inline-flex",flexDirection:props.compact ? "column" : "row",justifyContent:"center",alignItems:"center",gap:props.compact ? 0 : 3,padding:props.compact ? "0 3px" : "0 8px",background:"transparent",border:props.compact ? "none" : "1px solid " + (props.border || "rgba(255,255,255,0.35)"),borderRadius:7,color:col,fontSize:props.fontSize || 12.5,fontWeight:800,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",overflow:"hidden"}}>
        <svg width={props.compact ? 16 : 13} height={props.compact ? 16 : 13} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2" strokeLinecap="round" style={{flexShrink:0}}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/></svg>
        <span style={{overflow:"hidden",textOverflow:"ellipsis",fontSize:props.compact ? 9.5 : undefined,lineHeight:props.compact ? 1.1 : undefined,letterSpacing:props.compact ? 0.3 : undefined}}>{props.compact || me.code == "en" ? me.code.toUpperCase() : me.native}</span>
      </button>
      {open ? (
        <div data-testid="lang-menu" role="listbox" style={{position:"absolute",top:"calc(100% + 6px)",right:0,minWidth:190,maxHeight:360,overflowY:"auto",background:c.card,border:"1px solid " + c.border,borderRadius:10,boxShadow:"0 8px 24px rgba(0,0,0,0.3)",zIndex:400,padding:"4px 0"}}>
          {list.map(function(l){
            var on = l.code == cur;
            return (
              <button key={l.code} type="button" role="option" aria-selected={on} data-code={l.code} onClick={function(){ setLang(l.code); setOpen(false); }}
                style={{display:"flex",width:"100%",alignItems:"baseline",justifyContent:"space-between",gap:10,padding:"8px 14px",background:on ? c.blueSoft : "transparent",border:"none",cursor:"pointer",fontFamily:"inherit",textAlign:"left"}}>
                <span style={{fontSize:14,fontWeight:800,color:c.text1}}>{l.native}</span>
                <span style={{fontSize:11.5,fontWeight:600,color:c.text3}}>{l.name}{on ? " \u2713" : ""}</span>
              </button>
            );
          })}
          <div style={{fontSize:11,color:c.text3,padding:"6px 14px 4px",borderTop:"1px solid " + c.border,lineHeight:1.35}}>
            {supported ? "Only languages with a voice on this device are listed." : "This browser has no voice, so only English is listed."}
          </div>
        </div>
      ) : null}
    </div>
  );
}
