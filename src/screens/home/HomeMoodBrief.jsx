import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang, t } from "../../i18n/translations";
import { homeText, speechLocale, fillText } from "./homeLang";
import { num, pct, SENT_YELLOW, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeMoodBrief.jsx
// AI Market Mood strip + 1-Min Market Audio Brief, shared by Mobile and the
// Pro terminal. Both follow the language switcher (English, Telugu, Hindi).
// Mood label / stage use the existing lang packs (mood.*, stage.*). The
// brief is built only from live mood data (mm); the AI's free-text lines
// (mm.ai.now / watchNext) are English text, so they are used in English
// only. Speech uses the browser's own speechSynthesis; if the device has no
// voice for the chosen language, the brief text is shown instead.
// Rules: no backtick, no triple-equals, ASCII only.

function moodOf(mm){ return mm && mm.mood && mm.mood.score!=null ? mm.mood : null; }

function moodColor(c, mood){
  if(!mood) return SENT_YELLOW;
  var l = String(mood.label);
  if(l.indexOf("Bullish")>=0) return c.up;
  if(l.indexOf("Bearish")>=0) return c.down;
  return SENT_YELLOW;
}

function confText(tx, v){ return (tx.conf && tx.conf[v]) || String(v || ""); }

export function MoodStrip(props){
  var lang = useLang();
  var c = useTheme().c;
  var tx = homeText(lang);
  var mm = props.mm;
  var mood = moodOf(mm);
  var col = moodColor(c, mood);
  var setTab = props.setTab || function(){};
  var label = mood ? t("mood."+mood.label, mood.label) : "";
  var stage = mood ? t("stage."+mood.stage, mood.stage) : "";
  var aiNow = lang=="en" && mm && mm.ai && mm.ai.now ? mm.ai.now : null;
  return (
    <div onClick={function(){setTab("marketmood");}} style={{display:"flex",alignItems:"center",gap:props.wide?12:8,flexWrap:props.wide?"wrap":"nowrap",background:c.card,border:"1px solid "+c.border,borderRadius:props.radius||8,padding:"7px 10px",marginBottom:8,cursor:"pointer",boxSizing:"border-box"}}>
      <span style={{fontSize:10,fontWeight:800,color:c.text2,whiteSpace:"nowrap"}}>{tx.moodTitle}</span>
      {mood ? (
        <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0,flex:1,justifyContent:props.wide?"flex-start":"flex-end",flexWrap:props.wide?"wrap":"nowrap"}}>
          <span style={{width:7,height:7,borderRadius:"50%",background:col,flexShrink:0}}></span>
          <span style={{fontSize:12,fontWeight:900,color:col,whiteSpace:"nowrap"}}>{lang=="en" ? String(label).toUpperCase() : label}</span>
          <span style={{fontSize:10,color:c.text2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",...TNUM}}>{stage} &middot; {props.wide ? <span>{confText(tx, mood.confidence)} &middot; </span> : null}{mood.score}/100</span>
          {props.wide && aiNow ? <span style={{fontSize:11,color:c.text1,flex:1,minWidth:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{aiNow}</span> : null}
        </div>
      ) : <span style={{fontSize:10,color:c.text3,marginLeft:"auto"}}>{mm && mm.status=="loading" ? tx.loading : tx.unavailable}</span>}
      {props.wide ? <span style={{fontSize:10,fontWeight:800,color:c.blue,whiteSpace:"nowrap"}}>&rarr;</span> : null}
    </div>
  );
}

// Brief text in the chosen language, from live mood data only.
export function buildBriefText(mm, lang){
  var mood = moodOf(mm);
  if(!mood) return null;
  var tx = homeText(lang);
  var parts = [tx.intro];
  parts.push(fillText(tx.mood, {
    label: t("mood."+mood.label, mood.label),
    stage: t("stage."+mood.stage, mood.stage),
    conf: confText(tx, mood.confidence),
    score: mood.score
  }));
  var idx = mm.data && mm.data.indices ? mm.data.indices : null;
  var nf = idx && idx.NIFTY && idx.NIFTY.ltp!=null ? idx.NIFTY : null;
  if(nf){
    var ch = pct(nf.chgPct);
    var v = {ltp: num(nf.ltp,2), pct: ch==null ? "" : Math.abs(ch).toFixed(2)};
    parts.push(fillText(ch==null ? tx.niftyFlat : (ch>=0 ? tx.niftyUp : tx.niftyDown), v));
  }
  if(lang=="en" && mm.ai && mm.ai.now) parts.push(mm.ai.now);
  if(lang=="en" && mm.ai && mm.ai.watchNext) parts.push(fillText(tx.watch, {text: mm.ai.watchNext}));
  parts.push(tx.disclaimer);
  return parts.join(" ");
}

function hasVoiceFor(loc){
  try{
    var vs = window.speechSynthesis.getVoices() || [];
    if(vs.length==0) return true; // list not loaded yet - let the browser try
    var base = loc.slice(0,2).toLowerCase();
    for(var i=0;i<vs.length;i++){
      if(String(vs[i].lang || "").toLowerCase().replace("_","-").indexOf(base)==0) return true;
    }
    return false;
  }catch(e){ return false; }
}

export function AudioBrief(props){
  var lang = useLang();
  var c = useTheme().c;
  var tx = homeText(lang);
  var [speaking, setSpeaking] = useState(false);
  var [noVoice, setNoVoice] = useState(false);
  var briefText = buildBriefText(props.mm, lang);
  var canSpeak = false;
  try{ canSpeak = !!(window.speechSynthesis && window.SpeechSynthesisUtterance); }catch(e){}

  useEffect(function(){
    return function(){ try{ window.speechSynthesis.cancel(); }catch(e){} };
  }, []);
  // Stop and reset when the language changes.
  useEffect(function(){
    try{ window.speechSynthesis.cancel(); }catch(e){}
    setSpeaking(false); setNoVoice(false);
  }, [lang]);

  function toggle(){
    if(!canSpeak || !briefText) return;
    try{
      if(speaking){ window.speechSynthesis.cancel(); setSpeaking(false); return; }
      var loc = speechLocale(lang);
      if(!hasVoiceFor(loc)){ setNoVoice(true); return; }
      var u = new window.SpeechSynthesisUtterance(briefText);
      u.lang = loc;
      u.onend = function(){ setSpeaking(false); };
      u.onerror = function(){ setSpeaking(false); };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      setSpeaking(true);
    }catch(e){ setSpeaking(false); }
  }

  var ready = canSpeak && briefText;
  var sub = !canSpeak ? tx.briefNoAudio : (briefText ? (speaking ? tx.briefPlaying : tx.briefReady) : tx.briefWait);
  return (
    <div style={{background:c.card,border:"1px solid "+c.blue,borderRadius:props.radius||8,padding:"8px 10px",marginBottom:props.mb==null?8:props.mb,boxSizing:"border-box"}}>
      <div style={{display:"flex",alignItems:"center",gap:10}}>
        <button onClick={toggle} disabled={!ready} aria-label={speaking?"Stop brief":"Play brief"} style={{width:36,height:36,borderRadius:"50%",background:ready?c.blue:c.border,border:"none",cursor:ready?"pointer":"default",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
          {speaking ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="#FFFFFF"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M7 4l13 8-13 8V4z"/></svg>
          )}
        </button>
        <div style={{minWidth:0,flex:1}}>
          <div style={{fontSize:13,fontWeight:800,color:c.text1}}>{tx.briefTitle}</div>
          <div style={{fontSize:10,color:c.text2,lineHeight:1.35}}>{noVoice ? tx.briefNoVoice : sub}</div>
        </div>
      </div>
      {noVoice && briefText ? <div style={{fontSize:11,color:c.text1,lineHeight:1.5,marginTop:6}}>{briefText}</div> : null}
    </div>
  );
}
