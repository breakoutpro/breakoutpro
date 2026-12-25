// BreakoutPro - src/screens/learn/LearnModules.jsx
// Structured, Varsity-style Learn modules: Price Action, Scalping, Options Greeks and Risk
// Management, each with short lessons, key points, a quiz and a link to practice in the
// Paper Trading simulator. English and Telugu, switchable here. Progress stays on device.
// Exports ModuleList (for the Learn home) and ModuleView.
// Rules: no backtick, no triple-equals, ASCII only.

import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { getLang, ENGLISH_ONLY } from "../../i18n/translations";
import PRICE from "../../learn/priceaction";
import SCALP from "../../learn/scalping";
import GREEKS from "../../learn/greeks";
import RISK from "../../learn/risk";
import { readProgress, writeProgress, markLesson, markQuiz, modulePercent, scoreQuiz } from "../../learn/learnProgress";

export var MODULES = [PRICE, SCALP, GREEKS, RISK];

var UI = {
  en:{ modules:"LEARNING MODULES", lessons:"lessons", min:"min", lesson:"Lesson", of:"of", key:"Key points", next:"Next", prev:"Back", quiz:"Quiz", start:"Take the quiz", submit:"Check answers", score:"You scored", retry:"Try again", correct:"Correct answer", practice:"Practice in Paper Trading", payoff:"Try it in the Options tab", scalper:"Open Scalper Mode", done:"done", lang:"\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41", note:"For learning only. Not investment advice." },
  te:{ modules:"\u0c32\u0c46\u0c30\u0c4d\u0c28\u0c3f\u0c02\u0c17\u0c4d \u0c2e\u0c3e\u0c21\u0c4d\u0c2f\u0c42\u0c32\u0c4d\u0c38\u0c4d", lessons:"\u0c2a\u0c3e\u0c20\u0c3e\u0c32\u0c41", min:"\u0c28\u0c3f\u0c2e\u0c3f", lesson:"\u0c2a\u0c3e\u0c20\u0c02", of:"/", key:"\u0c2e\u0c41\u0c16\u0c4d\u0c2f\u0c3e\u0c02\u0c36\u0c3e\u0c32\u0c41", next:"\u0c24\u0c30\u0c4d\u0c35\u0c3e\u0c24", prev:"\u0c35\u0c46\u0c28\u0c15\u0c4d\u0c15\u0c3f", quiz:"\u0c15\u0c4d\u0c35\u0c3f\u0c1c\u0c4d", start:"\u0c15\u0c4d\u0c35\u0c3f\u0c1c\u0c4d \u0c2e\u0c4a\u0c26\u0c32\u0c41\u0c2a\u0c46\u0c1f\u0c4d\u0c1f\u0c02\u0c21\u0c3f", submit:"\u0c38\u0c2e\u0c3e\u0c27\u0c3e\u0c28\u0c3e\u0c32\u0c41 \u0c1a\u0c46\u0c15\u0c4d \u0c1a\u0c47\u0c2f\u0c02\u0c21\u0c3f", score:"\u0c2e\u0c40 \u0c38\u0c4d\u0c15\u0c4b\u0c30\u0c4d", retry:"\u0c2e\u0c33\u0c4d\u0c33\u0c40 \u0c2a\u0c4d\u0c30\u0c2f\u0c24\u0c4d\u0c28\u0c3f\u0c02\u0c1a\u0c02\u0c21\u0c3f", correct:"\u0c38\u0c30\u0c48\u0c28 \u0c38\u0c2e\u0c3e\u0c27\u0c3e\u0c28\u0c02", practice:"\u0c2a\u0c47\u0c2a\u0c30\u0c4d \u0c1f\u0c4d\u0c30\u0c47\u0c21\u0c3f\u0c02\u0c17\u0c4d\u200c\u0c32\u0c4b \u0c2a\u0c4d\u0c30\u0c3e\u0c15\u0c4d\u0c1f\u0c40\u0c38\u0c4d \u0c1a\u0c47\u0c2f\u0c02\u0c21\u0c3f", payoff:"Options \u0c1f\u0c4d\u0c2f\u0c3e\u0c2c\u0c4d\u200c\u0c32\u0c4b \u0c1f\u0c4d\u0c30\u0c48 \u0c1a\u0c47\u0c2f\u0c02\u0c21\u0c3f", scalper:"Scalper Mode \u0c24\u0c46\u0c30\u0c35\u0c02\u0c21\u0c3f", done:"\u0c2a\u0c42\u0c30\u0c4d\u0c24\u0c2f\u0c3f\u0c02\u0c26\u0c3f", lang:"English", note:"\u0c28\u0c47\u0c30\u0c4d\u0c1a\u0c41\u0c15\u0c4b\u0c35\u0c21\u0c3e\u0c28\u0c3f\u0c15\u0c3f \u0c2e\u0c3e\u0c24\u0c4d\u0c30\u0c2e\u0c47. \u0c2a\u0c46\u0c1f\u0c4d\u0c1f\u0c41\u0c2c\u0c21\u0c3f \u0c38\u0c32\u0c39\u0c3e \u0c15\u0c3e\u0c26\u0c41." }
};

var LKEY = "bp_learn_lang";
export function initialLearnLang(){
  if(ENGLISH_ONLY) return "en";
  try{ var s = localStorage.getItem(LKEY); if(s == "en" || s == "te") return s; }catch(e){}
  return getLang() == "te" ? "te" : "en";
}
function saveLang(l){ try{ localStorage.setItem(LKEY, l); }catch(e){} }

export function LangSwitch(props){
  var c = useTheme().c;
  if(ENGLISH_ONLY) return null;
  return (
    <button data-testid="learn-lang" onClick={function(){ var n = props.lang == "te" ? "en" : "te"; saveLang(n); props.setLang(n); }}
      style={{background:c.blueSoft,border:"none",borderRadius:8,padding:"6px 10px",color:c.blue,fontSize:12,fontWeight:800,cursor:"pointer"}}>{UI[props.lang].lang}</button>
  );
}

export function ModuleList(props){
  var c = useTheme().c;
  var u = UI[props.lang];
  var prog = props.progress;
  return (
    <div data-testid="learn-modules" style={{marginBottom:16}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
        <span style={{fontSize:12,color:c.text2,fontWeight:800,letterSpacing:0.6}}>{u.modules}</span>
        <LangSwitch lang={props.lang} setLang={props.setLang}/>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(min(100%, 260px), 1fr))",gap:8}}>
        {MODULES.map(function(m, i){
          var tx = m[props.lang];
          var pct = modulePercent(prog, m);
          return (
            <button key={m.id} onClick={function(){ props.onOpen(m.id); }} style={{textAlign:"left",background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:"11px 12px",cursor:"pointer",fontFamily:"inherit",color:c.text1}}>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:16}} dangerouslySetInnerHTML={{__html:m.icon}}/>
                <span style={{fontSize:13,fontWeight:800,flex:1}}>{(i + 1) + ". " + tx.title}</span>
                <span style={{fontSize:11,fontWeight:800,color:pct >= 100 ? c.up : c.text3,fontVariantNumeric:"tabular-nums"}}>{pct + "%"}</span>
              </div>
              <div style={{fontSize:12,color:c.text2,marginTop:4,lineHeight:1.45}}>{tx.summary}</div>
              <div style={{fontSize:11,color:c.text3,marginTop:6}}>{tx.lessons.length + " " + u.lessons + " \u00b7 " + u.quiz + " \u00b7 " + m.minutes + " " + u.min}</div>
              <div style={{height:3,background:c.border,borderRadius:2,marginTop:7,overflow:"hidden"}}><div style={{width:pct + "%",height:"100%",background:c.blue}}/></div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ModuleView(props){
  var c = useTheme().c;
  var mod = MODULES.filter(function(m){ return m.id == props.id; })[0] || MODULES[0];
  var lang = props.lang, u = UI[lang], tx = mod[lang];
  var [step, setStep] = useState(0); // 0..n-1 lessons, n = quiz
  var [answers, setAnswers] = useState({});
  var [checked, setChecked] = useState(false);
  var n = tx.lessons.length;
  var go = props.setTab || function(){};

  function save(p){ writeProgress(p); props.setProgress(p); }
  function toStep(s){
    if(step < n) save(markLesson(readProgress(), mod.id, step));
    setStep(s);
    try{ window.scrollTo(0, 0); }catch(e){}
  }
  function check(){
    setChecked(true);
    save(markQuiz(readProgress(), mod.id, scoreQuiz(tx.quiz, answers)));
  }

  var btn = {border:"none",borderRadius:10,padding:"10px 14px",fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:"inherit"};

  var body;
  if(step < n){
    var L = tx.lessons[step];
    body = (
      <div>
        <div style={{fontSize:11,color:c.text3,fontWeight:700,marginBottom:6}}>{u.lesson + " " + (step + 1) + " " + u.of + " " + n}</div>
        <div style={{fontSize:17,fontWeight:900,color:c.text1,marginBottom:8}}>{L.title}</div>
        <div style={{fontSize:14,color:c.text2,lineHeight:1.75}}>{L.body}</div>
        <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:12,marginTop:14}}>
          <div style={{fontSize:12,fontWeight:800,color:c.blue,marginBottom:8}}>{u.key}</div>
          {L.points.map(function(p, i){
            return <div key={i} style={{display:"flex",gap:8,marginBottom:7}}><span style={{width:6,height:6,borderRadius:3,background:c.blue,marginTop:7,flexShrink:0}}/><span style={{fontSize:13,color:c.text1,lineHeight:1.6}}>{p}</span></div>;
          })}
        </div>
        <div style={{display:"flex",gap:8,marginTop:16}}>
          {step > 0 ? <button onClick={function(){ toStep(step - 1); }} style={Object.assign({}, btn, {background:c.card,color:c.text1,border:"1px solid "+c.border})}>{u.prev}</button> : null}
          <button onClick={function(){ toStep(step + 1); }} style={Object.assign({}, btn, {flex:1,background:c.blue,color:"#FFFFFF"})}>{step == n - 1 ? u.start : u.next}</button>
        </div>
      </div>
    );
  }else{
    var score = scoreQuiz(tx.quiz, answers);
    body = (
      <div data-testid="learn-quiz">
        <div style={{fontSize:17,fontWeight:900,color:c.text1,marginBottom:10}}>{u.quiz}</div>
        {tx.quiz.map(function(q, qi){
          return (
            <div key={qi} style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:12,marginBottom:10}}>
              <div style={{fontSize:13,fontWeight:700,color:c.text1,lineHeight:1.6,marginBottom:8}}>{(qi + 1) + ". " + q.q}</div>
              {q.options.map(function(o, oi){
                var picked = answers[qi] == oi;
                var right = checked && oi == q.answer, wrong = checked && picked && oi != q.answer;
                return (
                  <button key={oi} disabled={checked} onClick={function(){ var a = Object.assign({}, answers); a[qi] = oi; setAnswers(a); }}
                    style={{display:"block",width:"100%",textAlign:"left",marginBottom:6,padding:"8px 10px",borderRadius:9,fontSize:13,fontFamily:"inherit",cursor:checked ? "default" : "pointer",
                      background:right ? "rgba(34,197,94,0.12)" : wrong ? "rgba(239,68,68,0.12)" : picked ? c.blueSoft : "transparent",
                      border:"1px solid " + (right ? c.up : wrong ? c.down : picked ? c.blue : c.border),color:c.text1}}>{o}</button>
                );
              })}
              {checked ? <div style={{fontSize:12,color:c.text2,lineHeight:1.6,marginTop:4}}>{u.correct + ": " + q.options[q.answer] + ". " + q.why}</div> : null}
            </div>
          );
        })}
        {checked ? (
          <div style={{fontSize:14,fontWeight:800,color:score == tx.quiz.length ? c.up : c.text1,marginBottom:10}}>{u.score + " " + score + " / " + tx.quiz.length}</div>
        ) : null}
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          {checked
            ? <button onClick={function(){ setAnswers({}); setChecked(false); }} style={Object.assign({}, btn, {background:c.card,color:c.text1,border:"1px solid "+c.border})}>{u.retry}</button>
            : <button disabled={Object.keys(answers).length < tx.quiz.length} onClick={check} style={Object.assign({}, btn, {flex:1,background:c.blue,color:"#FFFFFF",opacity:Object.keys(answers).length < tx.quiz.length ? 0.5 : 1})}>{u.submit}</button>}
        </div>
      </div>
    );
  }

  return (
    <div data-testid="learn-module" style={{background:c.bg,minHeight:"100%",paddingBottom:80,fontFamily:"Inter,Arial,sans-serif"}}>
      <div style={{background:c.card,padding:"10px 14px",borderBottom:"1px solid "+c.border,display:"flex",alignItems:"center",gap:10,position:"sticky",top:0,zIndex:10}}>
        <button aria-label="Back" onClick={props.onBack} style={{background:c.card2 || c.bg,border:"none",borderRadius:8,width:36,height:36,color:c.text1,fontSize:16,cursor:"pointer"}}>&#8592;</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:14,fontWeight:800,color:c.text1}}>{tx.title}</div>
          <div style={{fontSize:11,color:c.text3}}>{tx.summary}</div>
        </div>
        <LangSwitch lang={lang} setLang={props.setLang}/>
      </div>
      <div style={{display:"flex",gap:4,padding:"10px 16px 0"}}>
        {tx.lessons.concat([null]).map(function(x, i){ return <div key={i} onClick={function(){ toStep(i); }} style={{flex:1,height:4,borderRadius:2,cursor:"pointer",background:i <= step ? c.blue : c.border}}/>; })}
      </div>
      <div style={{padding:16,maxWidth:720,margin:"0 auto"}}>
        {body}
        <div style={{marginTop:18,display:"grid",gap:8}}>
          {mod.practice.map(function(tb){
            var label = tb == "paper" ? u.practice : tb == "scalper" ? u.scalper : u.payoff;
            return <button key={tb} onClick={function(){ go(tb); }} style={Object.assign({}, btn, {background:c.card,color:c.blue,border:"1px solid "+c.border,textAlign:"left"})}>{label + " \u203a"}</button>;
          })}
        </div>
        <div style={{fontSize:11,color:c.text3,marginTop:14}}>{u.note}</div>
      </div>
    </div>
  );
}
