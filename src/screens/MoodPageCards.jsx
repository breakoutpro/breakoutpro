import { useState } from "react";
import { fullSource } from "../components/news/newsSource.js";

// BreakoutPro - screens/MoodPageCards.jsx
// Dec 30 (his ask): the top of the Market Mood page, in his order -
//   1 Verdict (today's mood next to the daily trend), 2 Why it is moving (top reasons, biggest
//   first), 3 News impact (only with a real news source), 4 Next levels (daily levels, no minute
//   timing), 5 Sectors + Breadth. Laptop: 1-2 left, 3-5 right. Phone: the same cards, one under
//   the other. Each card shows a short line instead of going blank while its data loads.
// Data comes from the models in moodPageModel.js; nothing here computes or invents a number.
// Rules: no backtick, no triple-equals, ASCII only.

// Same as NewsCards' openStory: the full story in a new tab.
function openStory(link){ if(!link) return; try{ window.open(link, "_blank", "noopener,noreferrer"); }catch(e){} }

function Card(props){
  var MT = props.MT;
  return (
    <section data-testid={props.id} aria-label={props.title}
      style={{background:MT.CARD,border:"1px solid " + MT.BD,borderRadius:12,padding:props.wide ? "10px 16px" : "11px 13px",boxSizing:"border-box",minWidth:0}}>
      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8,marginBottom:6}}>
        <h2 style={{margin:0,fontSize:props.wide ? 16 : 15.5,fontWeight:900,color:MT.T1}}>{props.title}</h2>
        {props.right ? <span style={{fontSize:12,fontWeight:700,color:MT.T3,whiteSpace:"nowrap"}}>{props.right}</span> : null}
      </div>
      {props.children}
    </section>
  );
}
function Wait(props){ return <div style={{fontSize:13.5,color:props.MT.T2,padding:"4px 0"}}>{props.text || "Loading..."}</div>; }
function toneCol(c, MT, t){ return t == "up" ? c.up : (t == "down" ? c.down : MT.T2); }

export function VerdictCard(props){
  var MT = props.MT, c = props.c, wide = props.wide, m = props.mood, tr = props.trend, tx = props.tx;
  var col = m ? (m.tone == "down" ? c.down : (m.tone == "up" ? c.up : c.gold)) : MT.T2;
  var half = function(label, body){
    return <div style={{flex:1,minWidth:0,padding:wide ? "4px 0" : "2px 0"}}><div style={{fontSize:13,fontWeight:800,color:MT.T2}}>{label}</div>{body}</div>;
  };
  return (
    <Card id="mood-verdict" title="Verdict" MT={MT} wide={wide}>
      <div style={{display:"flex",gap:12,alignItems:"stretch"}}>
        {half("Today's Mood", m ? (
          <div style={{display:"flex",alignItems:"baseline",gap:6,flexWrap:"wrap"}}>
            <span data-testid="mood-score" style={{fontSize:wide ? 44 : 38,fontWeight:900,lineHeight:1.05,color:col,fontVariantNumeric:"tabular-nums",letterSpacing:-1}}>{m.score}<span style={{fontSize:15,fontWeight:800,color:MT.T3}}>/100</span></span>
            <span data-testid="mood-word" style={{fontSize:wide ? 19 : 17,fontWeight:900,color:col}}>{tx[m.wordKey]}</span>
          </div>) : <Wait MT={MT}/>)}
        <div aria-hidden="true" style={{width:1,background:MT.BD}}/>
        {half("Daily Trend", tr ? (
          <div data-testid="mood-trend" style={{fontSize:wide ? 30 : 26,fontWeight:900,lineHeight:1.2,color:toneCol(c, MT, tr.tone)}}>{tr.word}</div>) : <Wait MT={MT}/>)}
      </div>
      {props.line ? <div data-testid="mood-verdict-line" style={{fontSize:wide ? 14.5 : 14,fontWeight:700,color:MT.T1,lineHeight:1.4,marginTop:8,paddingTop:8,borderTop:"1px solid " + MT.BD}}>{props.line}</div> : null}
      <div style={{fontSize:11.5,color:MT.T3,marginTop:4}}>Mood = today's readings. Daily trend = 9 and 21-day averages of NIFTY.</div>
    </Card>
  );
}

function ReasonRow(props){
  var MT = props.MT, c = props.c, r = props.r, wide = props.wide;
  var col = r.missing ? MT.T3 : toneCol(c, MT, r.tone);
  return (
    <div data-testid="mood-reason-row" data-key={r.key} data-tone={r.tone}
      style={{display:"grid",gridTemplateColumns:"10px minmax(78px, auto) minmax(0, 1fr)",columnGap:8,rowGap:1,alignItems:"baseline",padding:wide ? "4px 0" : "6px 0",borderTop:"1px solid " + MT.BD,fontVariantNumeric:"tabular-nums"}}>
      <span aria-hidden="true" style={{width:9,height:9,borderRadius:5,background:col,alignSelf:"center"}}/>
      <b style={{fontSize:14,color:MT.T1,whiteSpace:"nowrap"}}>{r.name}</b>
      <span style={{fontSize:14,minWidth:0}}>
        <span style={{fontWeight:r.missing ? 600 : 800,color:col}}>{r.value}{r.pct ? " " + r.pct : ""}</span>
        {r.time ? <span style={{fontSize:11.5,fontWeight:600,color:MT.T3}}> {"\u2022"} {r.time}</span> : null}
      </span>
      <span/>
      <span style={{gridColumn:"2 / 4",fontSize:13,fontWeight:600,color:MT.T2,lineHeight:1.3}}>{r.note}</span>
    </div>
  );
}

// Dec 30 (his fix): falling market - negative reasons first, positive ones under "Support";
// rising market - positive first, negative under "Pressure". Dollar Index, USD/INR and Global
// are always shown (with "No data right now" when missing). The rest open with "Show all".
export function ReasonsCard(props){
  var MT = props.MT, c = props.c, wide = props.wide, v = props.view;
  var [all, setAll] = useState(false);
  var row = function(r){ return <ReasonRow key={r.key} r={r} MT={MT} c={c} wide={wide}/>; };
  var sub = function(t, id){ return <div data-testid={id} style={{fontSize:12.5,fontWeight:900,color:MT.T2,letterSpacing:0.3,margin:"8px 0 2px"}}>{t}</div>; };
  return (
    <Card id="mood-reasons" title={props.title} MT={MT} wide={wide} right="Biggest move first">
      {!v || (!v.main.length && !v.other.length) ? <Wait MT={MT}/> : v.main.map(row)}
      {v && v.other.length ? sub(v.otherTitle, "mood-reasons-other") : null}
      {v && v.other.length ? v.other.map(row) : null}
      {v && all && v.more.length ? sub("More reasons", "mood-reasons-extra") : null}
      {v && all ? v.more.map(row) : null}
      {v && v.more.length ? (
        <button type="button" data-testid="mood-reasons-more" onClick={function(){ setAll(!all); }}
          style={{background:"none",border:"none",padding:"6px 0 0",color:c.blue,fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>
          {all ? "Show less" : "Show all " + (v.main.length + v.other.length + v.more.length)}
        </button>) : null}
    </Card>
  );
}

export function NewsImpactCard(props){
  var MT = props.MT, wide = props.wide, list = props.list || [];
  if(!list.length) return null;
  return (
    <Card id="mood-news" title="News impact" MT={MT} wide={wide}>
      {list.map(function(x, i){
        var n = x.n;
        return (
          <div key={(n.link || n.title) + i} data-testid="mood-news-row" role="button" tabIndex={0}
            onClick={function(){ if(n.link) openStory(n.link); }} onKeyDown={function(e){ if(e.key == "Enter" && n.link) openStory(n.link); }}
            style={{padding:"6px 0",borderTop:i ? "1px solid " + MT.BD : "none",cursor:n.link ? "pointer" : "default"}}>
            <div style={{display:"flex",gap:8,alignItems:"baseline",minWidth:0}}>
              <span data-testid="mood-news-tag" style={{flex:"0 0 auto",fontSize:11,fontWeight:900,color:props.c.blue,border:"1px solid " + props.c.blue,borderRadius:5,padding:"0 5px"}}>{x.tag}</span>
              <span style={{fontSize:14,fontWeight:800,color:MT.T1,lineHeight:1.3,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{n.title}</span>
            </div>
            <div style={{fontSize:12.5,fontWeight:600,color:MT.T2,marginTop:2}}>{x.line}</div>
            <div style={{fontSize:11.5,color:MT.T3,marginTop:1}}>{n.time ? n.time + " - " : ""}{fullSource(n.source)}</div>
          </div>
        );
      })}
    </Card>
  );
}

function fmt(v){ return Math.round(v).toLocaleString("en-IN"); }
// Dec 30 (his fix): named "Key Levels Today" (a minute-by-minute name waits for an intraday
// feed). A price below the lower level puts the dot outside the bar on the left in red with
// "Down case triggered"; above the upper level, outside on the right in green with "Up case
// triggered". Distances are always plain positive points.
export function LevelsCard(props){
  var MT = props.MT, c = props.c, wide = props.wide, L = props.levels;
  var out = L && L.state != "inside";
  var dotCol = !L ? c.blue : (L.state == "below" ? c.down : (L.state == "above" ? c.up : c.blue));
  var dotLeft = !L ? "0" : (L.state == "below" ? "-22px" : (L.state == "above" ? "calc(100% + 6px)" : "clamp(0px, calc(" + L.pos + "% - 8px), calc(100% - 16px))"));
  return (
    <Card id="mood-levels" title="Key Levels Today" MT={MT} wide={wide} right="Daily levels">
      {!L ? <Wait MT={MT}/> : (
        <div data-testid="mood-levels-body" data-state={L.state}>
          {L.badge ? <div data-testid="mood-level-badge" style={{display:"inline-block",fontSize:13,fontWeight:900,color:"#fff",background:dotCol,borderRadius:6,padding:"2px 8px",marginBottom:6}}>{L.badge}</div> : null}
          <div style={{display:"grid",gridTemplateColumns:"1fr auto 1fr",alignItems:"end",gap:8,fontVariantNumeric:"tabular-nums"}}>
            <div><div style={{fontSize:12,fontWeight:700,color:MT.T3}}>Lower level</div><div data-testid="mood-level-down" style={{fontSize:19,fontWeight:900,color:MT.T1}}>{fmt(L.down)}</div><div data-testid="mood-level-down-pts" style={{fontSize:12.5,fontWeight:700,color:L.state == "below" ? c.down : MT.T2}}>{L.downText}</div></div>
            <div style={{textAlign:"center"}}><div style={{fontSize:12,fontWeight:700,color:MT.T3}}>NIFTY now</div><div data-testid="mood-level-now" style={{fontSize:19,fontWeight:900,color:out ? dotCol : c.blue}}>{fmt(L.price)}</div></div>
            <div style={{textAlign:"right"}}><div style={{fontSize:12,fontWeight:700,color:MT.T3}}>Upper level</div><div data-testid="mood-level-up" style={{fontSize:19,fontWeight:900,color:MT.T1}}>{fmt(L.up)}</div><div data-testid="mood-level-up-pts" style={{fontSize:12.5,fontWeight:700,color:L.state == "above" ? c.up : MT.T2}}>{L.upText}</div></div>
          </div>
          <div aria-hidden="true" style={{position:"relative",height:8,borderRadius:4,background:MT.BD,margin:"9px 24px 4px"}}>
            <span data-testid="mood-level-dot" style={{position:"absolute",top:-4,left:dotLeft,width:16,height:16,borderRadius:8,background:dotCol,border:"3px solid " + MT.CARD,boxSizing:"border-box"}}/>
          </div>
          <div data-testid="mood-level-line" style={{fontSize:13.5,fontWeight:700,color:out ? dotCol : MT.T1,lineHeight:1.35,marginTop:4}}>{L.line}</div>
          <div style={{fontSize:11.5,color:MT.T3,marginTop:3}}>No verified intraday feed, so these are daily levels with no minute timing.</div>
        </div>
      )}
    </Card>
  );
}

export function SectorsBreadthCard(props){
  var MT = props.MT, c = props.c, wide = props.wide, b = props.breadth, secs = (props.sectors || []).filter(function(s){ return s && typeof s.chgPct == "number"; });
  var sorted = secs.slice().sort(function(a, x){ return x.chgPct - a.chgPct; });
  var tot = b ? b.adv + b.dec : 0;
  return (
    <Card id="mood-sectors" title="Sectors + Breadth" MT={MT} wide={wide}>
      {b && tot > 0 ? (
        <div data-testid="mood-breadth">
          <div style={{display:"flex",justifyContent:"space-between",fontSize:13.5,fontWeight:800,fontVariantNumeric:"tabular-nums"}}>
            <span style={{color:c.up}}>{b.adv} up</span><span style={{color:MT.T3,fontWeight:600,fontSize:12}}>50 large caps</span><span style={{color:c.down}}>{b.dec} down</span>
          </div>
          <div aria-hidden="true" style={{display:"flex",height:10,borderRadius:5,overflow:"hidden",marginTop:4,background:MT.BD}}>
            <span style={{width:(b.adv / tot * 100) + "%",background:c.up}}/><span style={{width:(b.dec / tot * 100) + "%",background:c.down}}/>
          </div>
        </div>
      ) : null}
      {sorted.length ? (
        <div data-testid="mood-sector-list" style={{display:"grid",gridTemplateColumns:"repeat(3, minmax(0, 1fr))",gap:6,marginTop:b ? 9 : 0}}>
          {sorted.map(function(s){
            var col = s.chgPct > 0 ? c.up : (s.chgPct < 0 ? c.down : MT.T2);
            return (
              <div key={s.name} style={{border:"1px solid " + MT.BD,borderRadius:8,padding:"4px 8px",fontVariantNumeric:"tabular-nums"}}>
                <div style={{fontSize:12.5,fontWeight:800,color:MT.T1}}>{s.name}</div>
                <div style={{fontSize:13,fontWeight:800,color:col}}>{(s.chgPct > 0 ? "+" : "") + s.chgPct.toFixed(2)}%</div>
              </div>
            );
          })}
        </div>
      ) : null}
      {!sorted.length && !(b && tot > 0) ? <Wait MT={MT}/> : null}
    </Card>
  );
}
