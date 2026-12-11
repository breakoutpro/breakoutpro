import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useLang, setLang } from "../i18n/translations";

// BreakoutPro - components/LangSwitch.jsx
// The top-bar language switcher (Mobile Home header, mobile TopBar and the
// desktop GlobalHeader all use this one component).
// English, Telugu and Hindi are live; Tamil and Kannada stay "Soon".
// Choosing a language calls setLang() from i18n/translations, which saves
// it (bp_lang) and updates every screen with no reload.
// props: height (default 26), fontSize (default 11)
// Rules: no backtick, no triple-equals, ASCII only.

var OPTIONS = [
  {code:"en", short:"EN", name:"English", live:true},
  {code:"te", short:"TE", name:"Telugu", live:true},
  {code:"hi", short:"HI", name:"Hindi", live:true},
  {code:"ta", short:"TA", name:"Tamil", live:false},
  {code:"kn", short:"KN", name:"Kannada", live:false}
];

export default function LangSwitch(props){
  var c = useTheme().c;
  var cur = useLang();
  var [open, setOpen] = useState(false);
  var curShort = "EN";
  OPTIONS.forEach(function(o){ if(o.code==cur && o.live) curShort = o.short; });

  function pick(o){
    if(!o.live) return;
    setLang(o.code);
    setOpen(false);
  }

  return (
    <div style={{position:"relative",flexShrink:0}}>
      <button onClick={function(){setOpen(!open);}} aria-label="Language" aria-expanded={open} style={{background:"none",border:"1px solid "+c.border,borderRadius:6,height:props.height||26,padding:"0 7px",cursor:"pointer",color:c.text1,fontSize:props.fontSize||11,fontWeight:800,fontFamily:"inherit"}}>{curShort} &#9662;</button>
      {open ? <div onClick={function(){setOpen(false);}} style={{position:"fixed",inset:0,zIndex:49}}></div> : null}
      {open ? (
        <div style={{position:"absolute",top:"120%",right:0,zIndex:50,background:c.card,border:"1px solid "+c.border,borderRadius:8,padding:4,minWidth:160,boxShadow:"0 6px 18px rgba(0,0,0,0.4)"}}>
          {OPTIONS.map(function(o){
            var active = o.code==cur;
            return (
              <button key={o.code} onClick={function(){pick(o);}} style={{display:"flex",width:"100%",boxSizing:"border-box",justifyContent:"space-between",alignItems:"center",background:active?c.blueSoft:"none",border:"none",borderRadius:6,padding:"7px 8px",cursor:o.live?"pointer":"default",fontSize:12,color:o.live?c.text1:c.text3,fontWeight:active?800:600,fontFamily:"inherit"}}>
                <span>{o.short} &middot; {o.name}</span>
                <span style={{fontSize:9,color:active?c.blue:c.text3}}>{active ? "Active" : (o.live ? "" : "Soon")}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
