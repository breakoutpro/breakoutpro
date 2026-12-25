import { useState, useEffect, useRef } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useLang, setLang, englishOnly } from "../i18n/translations";
import { useSharedMood } from "../state/sharedMood";
import { useMarketMood } from "../hooks/useMarketMood";
import { useLiveScanner, nseSessionOpen } from "../state/liveFeeds";
import { useOptionChainSnapshot } from "../hooks/useOptionChainSnapshot";
import { useFiiDii } from "../state/fiiDiiFeed";
import { speak, codeFor, voiceSupported, whenVoicesReady } from "../alerts/voiceEngine.js";
import { deskText } from "../desk/deskLang";
import { fmt } from "../desk/mentorModel.js";
import { copilotText, copilotLang } from "../voice/copilotLang";
import { detectIntent } from "../voice/copilotIntent";
import { answerFor, spokenText } from "../voice/copilotModel";
import { MicButton, AnswerCard, QuestionChips } from "../voice/CopilotParts";

// BreakoutPro - screens/VoiceAssistant.jsx (tab "voice")
// Voice Market Co-Pilot (Dec 19). The trader asks by voice or by typing, in
// Telugu, Hindi or English ("NIFTY ippudu ela undi?"), and hears the answer
// in the same language. Answers are built in the app from its own live data
// (no AI key needed): market-mood indices, the NIFTY 50 daily scan (CPR,
// pivots, breadth, sectors, EMA 20 / 50, RSI 14), the Dhan option chain (PCR,
// Max Pain, walls) and the NSE FII / DII report. The card shows the numbers
// used, the sources and the IST time. Data words only; not SEBI registered.
// Voice input: the browser's SpeechRecognition (Chrome on Android, Chrome /
// Edge on a computer; Safari partly; Firefox none -> typed question).
// Voice output: alerts/voiceEngine.js (best natural female voice per language).
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

var LANG_CHIPS = [
  { code:"te", label:"\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41" },
  { code:"hi", label:"\u0939\u093f\u0928\u094d\u0926\u0940" },
  { code:"en", label:"English" }
];
// Dec 25 (his ask): English only.
LANG_CHIPS = englishOnly(LANG_CHIPS);

function dayLabel(d){
  var t = new Date(String(d) + "T12:00:00+05:30");
  if(!isFinite(t.getTime())) return null;
  try { return t.toLocaleDateString("en-IN", { day:"numeric", month:"short", timeZone:"Asia/Kolkata" }); } catch(e){ return String(d); }
}

function recognizer(){
  if(typeof window == "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function VoiceAssistant(props){
  var shared = useSharedMood();
  if(shared) return <CopilotView {...props} mm={shared}/>;
  return <OwnFeed {...props}/>;
}

function OwnFeed(props){
  var mm = useMarketMood();
  return <CopilotView {...props} mm={mm}/>;
}

function CopilotView(props){
  var c = useTheme().c;
  var lang = copilotLang(useLang());
  var dtx = deskText(lang), vtx = copilotText(lang);
  var mm = props.mm || {};
  var scan = useLiveScanner();
  var fii = useFiiDii();
  var optN = useOptionChainSnapshot("NIFTY");
  var optB = useOptionChainSnapshot("BANKNIFTY");
  var [asked, setAsked] = useState(null);
  var [typed, setTyped] = useState("");
  var [listening, setListening] = useState(false);
  var [heard, setHeard] = useState("");
  var [err, setErr] = useState(null);
  var [note, setNote] = useState(null);
  var [speaking, setSpeaking] = useState(false);
  var [history, setHistory] = useState([]);
  var recRef = useRef(null);
  var heardRef = useRef("");
  var errRef = useRef(false);
  var spokenRef = useRef(null);
  var SR = recognizer();

  var syms = (scan.movers || []).map(function(m){ return m.sym; });

  function ask(q){
    var text = String(q || "").trim();
    if(!text) return;
    var intent = detectIntent(text, syms);
    setErr(null);
    setAsked({ q:text, intent:intent, at:Date.now(), id:Date.now() + Math.random() });
    setHistory(function(h){ return [text].concat(h.filter(function(x){ return x != text; })).slice(0, 5); });
  }

  function say(text){
    if(!text) return;
    if(!voiceSupported()){ setNote(vtx.noSpeech); return; }
    whenVoicesReady().then(function(){
      var r = speak(text, lang, { onstart:function(){ setSpeaking(true); }, onend:function(){ setSpeaking(false); } });
      if(!r.ok) setNote(vtx.noSpeech);
      else setNote(r.exact ? null : fmt(vtx.noVoice, { l:vtx.langName[lang] }));
    });
  }

  function stopSpeaking(){
    try{ if(window.speechSynthesis) window.speechSynthesis.cancel(); }catch(e){}
    setSpeaking(false);
  }

  function stopMic(){
    try{ if(recRef.current) recRef.current.stop(); }catch(e){}
  }

  function startMic(){
    if(!SR){ setErr(vtx.noMic); return; }
    stopSpeaking();
    var rec;
    try{ rec = new SR(); }catch(e){ setErr(vtx.noMic); return; }
    rec.lang = codeFor(lang);
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    heardRef.current = "";
    errRef.current = false;
    rec.onresult = function(e){
      var done = "", part = "";
      for(var i = 0; i < e.results.length; i++){
        var r = e.results[i];
        if(r.isFinal) done += r[0].transcript; else part += r[0].transcript;
      }
      heardRef.current = (done || part).trim();
      setHeard(heardRef.current);
    };
    rec.onerror = function(e){
      var k = e && e.error;
      if(k == "aborted") return;
      errRef.current = true;
      if(k == "not-allowed" || k == "service-not-allowed") setErr(vtx.micDenied);
      else if(k == "no-speech") setErr(vtx.heardNothing);
      else setErr(vtx.micErr);
    };
    rec.onend = function(){
      setListening(false);
      recRef.current = null;
      var q = heardRef.current;
      if(q) ask(q);
      else if(!errRef.current) setErr(vtx.heardNothing);
    };
    recRef.current = rec;
    setErr(null);
    setHeard("");
    try{ rec.start(); setListening(true); }catch(e){ setErr(vtx.micErr); }
  }

  useEffect(function(){
    return function(){
      try{ if(recRef.current) recRef.current.abort(); }catch(e){}
      try{ if(window.speechSynthesis) window.speechSynthesis.cancel(); }catch(e){}
    };
  }, []);

  var idx = mm.data && mm.data.indices ? mm.data.indices : {};
  var optSym = asked && asked.intent.sym == "BANKNIFTY" ? "BANKNIFTY" : "NIFTY";
  var opt = optSym == "BANKNIFTY" ? optB : optN;
  var data = { idx:idx, levels:scan.levels, breadth:scan.breadth, sectors:scan.sectors, benchmark:scan.benchmark,
    movers:scan.movers, opt:opt.summary, optSym:opt.state == "ok" ? optSym : null, fii:fii.data };
  var ans = asked ? answerFor(asked.intent, data, dtx, vtx) : null;
  var waiting = false;
  if(ans && !ans.ok){
    var k = asked.intent.k;
    var mmLoad = mm.status == "loading", scLoad = scan.state == "loading" || scan.state == "idle";
    if(k == "index") waiting = mmLoad || scLoad;
    else if(k == "stock" || k == "sector") waiting = scLoad;
    else if(k == "vix") waiting = mmLoad;
    else if(k == "options") waiting = opt.state == "loading";
    else if(k == "fii") waiting = fii.state == "loading" || fii.state == "idle";
  }

  // Speak each answer once, when its data is in (or known to be missing).
  useEffect(function(){
    if(!asked || !ans || waiting || spokenRef.current == asked.id) return;
    spokenRef.current = asked.id;
    say(spokenText(ans, vtx));
  });

  var scanDay = null;
  (scan.levels || []).forEach(function(l){ if(l && l.sym == "NIFTY" && l.prevDate) scanDay = l.prevDate; });
  var scanDate = scanDay ? dayLabel(scanDay) : null;
  var live = asked && (asked.intent.k == "index" || asked.intent.k == "stock" || asked.intent.k == "options" || asked.intent.k == "vix" || asked.intent.k == "sector");
  var inp = {flex:1,minWidth:0,background:c.bg,border:"1px solid "+c.border,borderRadius:10,padding:"10px 12px",color:c.text1,fontSize:14,fontFamily:"inherit",boxSizing:"border-box"};

  return (
    <div data-testid="voice-copilot" style={{background:c.bg,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:90,color:c.text1}}>
      <div style={{background:c.card,padding:"10px 14px",borderBottom:"1px solid "+c.border,display:"flex",alignItems:"center",gap:10}}>
        <button type="button" onClick={props.onBack} aria-label="Back" style={{background:"none",border:"1px solid "+c.border,borderRadius:8,width:40,height:40,color:c.text1,fontSize:16,cursor:"pointer",flexShrink:0}}>&#8592;</button>
        <div style={{minWidth:0,flex:1}}>
          <div style={{fontSize:16,fontWeight:900,color:c.text1}}>{vtx.title}</div>
          <div style={{fontSize:11,color:c.text2,lineHeight:1.4}}>{vtx.sub}</div>
        </div>
      </div>

      <div style={{maxWidth:720,margin:"0 auto",padding:"14px",display:"flex",flexDirection:"column",gap:14}}>
        <div style={{display:"flex",gap:6,justifyContent:"center"}}>
          {LANG_CHIPS.map(function(l){
            var on = lang == l.code;
            return <button key={l.code} type="button" aria-pressed={on} onClick={function(){ stopMic(); setLang(l.code); }}
              style={{background:on ? c.blue : "none",border:"1px solid "+(on ? c.blue : c.border),borderRadius:16,padding:"6px 14px",fontSize:13,fontWeight:800,color:on ? "#FFFFFF" : c.text1,cursor:"pointer",fontFamily:"inherit"}}>{l.label}</button>;
          })}
        </div>

        <MicButton listening={listening} onClick={listening ? stopMic : startMic} label={vtx.tapMic} stopLabel={vtx.listening} heard={listening ? heard : ""} disabled={!SR}/>

        <form onSubmit={function(e){ e.preventDefault(); ask(typed); setTyped(""); }} style={{display:"flex",gap:8}}>
          <input value={typed} onChange={function(e){ setTyped(e.target.value); }} placeholder={vtx.typeHere} aria-label={vtx.typeHere} style={inp}/>
          <button type="submit" style={{background:c.blue,border:"none",borderRadius:10,padding:"0 18px",color:"#FFFFFF",fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>{vtx.ask}</button>
        </form>

        {!SR ? <div style={{fontSize:12,color:c.text2,textAlign:"center"}}>{vtx.noMic}</div> : null}
        {err ? <div role="alert" style={{fontSize:12,color:c.down,textAlign:"center"}}>{err}</div> : null}

        {ans ? <AnswerCard ans={ans} q={asked.q} at={asked.at} waiting={waiting} closed={live && !nseSessionOpen()} speaking={speaking}
          onSpeak={function(){ say(spokenText(ans, vtx)); }} onStop={stopSpeaking} dtx={dtx} vtx={vtx} scanDate={scanDate}/> : null}
        {note ? <div style={{fontSize:11,color:c.text2,lineHeight:1.5}}>{note}</div> : null}

        <QuestionChips title={vtx.tryAsking} items={vtx.quick} onPick={ask}/>
        {history.length ? <QuestionChips title={vtx.recent} items={history} onPick={ask}/> : null}

        <div style={{fontSize:11,color:c.text3,lineHeight:1.5}}>{vtx.support}</div>
        <div style={{fontSize:11,color:c.text3,lineHeight:1.5,textAlign:"center"}}>{dtx.disclaimer}</div>
      </div>
      <style>{"@keyframes vc-ring{0%{transform:scale(0.85);opacity:0.8}100%{transform:scale(1.35);opacity:0}}"}</style>
    </div>
  );
}
