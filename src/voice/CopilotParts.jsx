import { useTheme } from "../theme/ThemeProvider";
import { fmt } from "../desk/mentorModel.js";

// BreakoutPro - src/voice/CopilotParts.jsx
// Pieces of the Voice Market Co-Pilot screen: the mic button, the answer card
// (question, head, the numbers used, sources, IST time) and the question chips.
// MicNavButton is the small mic icon in the headers that opens the screen.
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

export function toneCol(c, tone){
  if(tone == "up") return c.up;
  if(tone == "down") return c.down;
  if(tone == "warn") return c.warn || "#F59E0B";
  if(tone == "na") return c.text3;
  return c.blue;
}

export function istTime(ms){
  var d = new Date(ms + 19800000);
  var h = d.getUTCHours(), m = d.getUTCMinutes();
  return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
}

function MicGlyph(p){
  return (
    <svg width={p.size || 18} height={p.size || 18} viewBox="0 0 24 24" fill="none" stroke={p.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3"/>
      <path d="M5 10a7 7 0 0 0 14 0"/>
      <line x1="12" y1="17" x2="12" y2="22"/>
    </svg>
  );
}

// Header icon: opens the co-pilot. style lets each header keep its own size.
export function MicNavButton(p){
  var c = useTheme().c;
  return (
    <button type="button" data-testid="voice-copilot-open" onClick={p.onClick} aria-label="Voice Market Co-Pilot" title="Voice Market Co-Pilot"
      style={Object.assign({background:"none",border:"none",padding:4,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}, p.style || {})}>
      <MicGlyph color={p.color || c.text1} size={p.size}/>
    </button>
  );
}

export function MicButton(p){
  var c = useTheme().c;
  var on = !!p.listening;
  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:10}}>
      <div style={{position:"relative"}}>
        {on ? <div style={{position:"absolute",inset:-12,borderRadius:"50%",border:"2px solid "+c.blue,opacity:0.5,animation:"vc-ring 1.2s ease-out infinite"}}/> : null}
        <button type="button" data-testid="voice-mic" onClick={p.onClick} aria-pressed={on} aria-label={on ? p.stopLabel : p.label} disabled={p.disabled}
          style={{width:84,height:84,borderRadius:"50%",background:on ? c.down : c.blue,border:"none",cursor:p.disabled ? "not-allowed" : "pointer",opacity:p.disabled ? 0.45 : 1,display:"flex",alignItems:"center",justifyContent:"center"}}>
          {on ? <span style={{width:22,height:22,borderRadius:4,background:"#FFFFFF"}}/> : <MicGlyph color="#FFFFFF" size={34}/>}
        </button>
      </div>
      <div style={{fontSize:13,fontWeight:700,color:on ? c.down : c.text2,textAlign:"center"}}>{on ? p.stopLabel : p.label}</div>
      {p.heard ? <div style={{fontSize:13,color:c.text1,fontStyle:"italic",textAlign:"center",maxWidth:320}}>"{p.heard}"</div> : null}
    </div>
  );
}

// ans from copilotModel.answerFor. p: q, at, waiting, closed, speaking,
// onSpeak, onStop, dtx, vtx, scanDate.
export function AnswerCard(p){
  var c = useTheme().c;
  var ans = p.ans, dtx = p.dtx, vtx = p.vtx;
  if(!ans) return null;
  var tone = p.waiting ? "na" : ans.tone;
  function srcLabel(s){
    var t = dtx[s] || vtx[s] || s;
    return s == "srcScan" && p.scanDate ? t + " (" + fmt(dtx.dataAsOf, { d:p.scanDate }) + ")" : t;
  }
  var btn = {background:"none",border:"1px solid "+c.border,borderRadius:8,padding:"6px 12px",fontSize:12,fontWeight:800,color:c.text1,cursor:"pointer",fontFamily:"inherit"};
  return (
    <div data-testid="voice-answer" aria-live="polite" style={{background:c.card,border:"1px solid "+c.border,borderLeft:"4px solid "+toneCol(c, tone),borderRadius:12,padding:"12px 14px"}}>
      <div style={{fontSize:11,fontWeight:800,color:c.text3,marginBottom:4}}>{vtx.youAsked}: <span style={{color:c.text2,fontWeight:600}}>"{p.q}"</span></div>
      <div style={{fontSize:16,fontWeight:900,color:toneCol(c, tone),lineHeight:1.35}}>{p.waiting ? dtx.loading : ans.head}</div>
      {!p.waiting && ans.lines.length && !ans.help ? <div style={{fontSize:10,fontWeight:800,letterSpacing:0.5,color:c.text3,marginTop:8}}>{vtx.numbersUsed}</div> : null}
      {!p.waiting ? ans.lines.map(function(l, i){
        return (
          <div key={i} style={{display:"flex",gap:8,alignItems:"flex-start",marginTop:6}}>
            <span style={{width:7,height:7,borderRadius:4,background:toneCol(c, l.tone),marginTop:6,flexShrink:0}}/>
            <span style={{fontSize:13,color:c.text1,lineHeight:1.5}}>{l.t}</span>
          </div>
        );
      }) : null}
      {!p.waiting && !ans.help ? (
        <div style={{fontSize:10,color:c.text3,marginTop:10,lineHeight:1.5}}>
          {p.at ? fmt(dtx.checkedAt, { t:istTime(p.at) }) : ""}
          {ans.src && ans.src.length ? " | " + dtx.sources + ": " + ans.src.map(srcLabel).join(", ") : ""}
          {p.closed ? <span style={{display:"block"}}>{dtx.closed}</span> : null}
        </div>
      ) : null}
      {!p.waiting ? (
        <div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}>
          {p.speaking
            ? <button type="button" onClick={p.onStop} style={Object.assign({}, btn, {borderColor:c.down,color:c.down})}>{vtx.stop}</button>
            : <button type="button" data-testid="voice-speak" onClick={p.onSpeak} style={btn}>{vtx.speakAgain}</button>}
        </div>
      ) : null}
    </div>
  );
}

export function QuestionChips(p){
  var c = useTheme().c;
  if(!p.items || !p.items.length) return null;
  return (
    <div>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:0.5,color:c.text3,marginBottom:8}}>{p.title}</div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        {p.items.map(function(q, i){
          return <button key={i} type="button" onClick={function(){ p.onPick(q); }}
            style={{background:c.card,border:"1px solid "+c.border,borderRadius:16,padding:"7px 12px",fontSize:12,fontWeight:600,color:c.text1,cursor:"pointer",fontFamily:"inherit",textAlign:"left"}}>{q}</button>;
        })}
      </div>
    </div>
  );
}
