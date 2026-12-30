import { useState, useEffect } from "react";
import { fullSource } from "../components/news/newsSource.js";
import { mtx } from "./moodI18n.js";

// BreakoutPro - screens/MoodPageCards.jsx
// Dec 30 (his ask, final): the Market Mood page is a top strip and four cards, the same on phone
// and laptop - 1 Verdict, 2 Why falling / rising (top 5 + Support), 3 News impact (market news
// only), 4 Key Levels Today with Sectors + Breadth. Every word comes from moodI18n in the app's
// language; market terms stay in English. Nothing here computes or invents a number.
// Rules: no backtick, no triple-equals, ASCII only.

function openStory(link){ if(!link) return; try{ window.open(link, "_blank", "noopener,noreferrer"); }catch(e){} }
function isNum(v){ return typeof v == "number" && isFinite(v); }
function fmt(v){ return Math.round(v).toLocaleString("en-IN"); }
function fmt2(v){ return v.toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 }); }

function Card(props){
  var MT = props.MT;
  return (
    <section data-testid={props.id} aria-label={props.title}
      style={{background:MT.CARD,border:"1px solid " + MT.BD,borderRadius:12,padding:props.wide ? "8px 14px" : "10px 12px",boxSizing:"border-box",minWidth:0,maxWidth:"100%",overflow:"hidden"}}>
      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8,marginBottom:4}}>
        <h2 style={{margin:0,fontSize:15.5,fontWeight:900,color:MT.T1}}>{props.title}</h2>
        {props.right ? <span style={{fontSize:12,fontWeight:700,color:MT.T3,whiteSpace:"nowrap"}}>{props.right}</span> : null}
      </div>
      {props.children}
    </section>
  );
}
function Wait(props){ return <div style={{fontSize:13.5,color:props.MT.T2,padding:"4px 0"}}>{mtx(props.L, "loading")}</div>; }
function toneCol(c, MT, t){ return t == "up" ? c.up : (t == "down" ? c.down : MT.T2); }

// Top strip for scalpers: NIFTY, BANKNIFTY, VIX with points and %, and how old the price is,
// counted every second from the quote's own time. "Live" only while the market is open and the
// price is at most 15 s old; older is "Delayed"; out of hours "Closed".
export function ageText(L, ts, now){
  if(!isNum(ts)) return mtx(L, "upd_none");
  var s = Math.max(0, Math.floor((now - ts) / 1000));
  if(s < 60) return mtx(L, "upd_s", { n:s });
  if(s < 3600) return mtx(L, "upd_m", { m:Math.floor(s / 60), s:s % 60 });
  return mtx(L, "upd_h", { h:Math.floor(s / 3600) });
}
export function stripState(open, ts, now){
  if(!open) return "closed";
  return isNum(ts) && now - ts <= 15000 ? "live" : "delayed";
}
export function MoodStrip(props){
  var MT = props.MT, c = props.c, wide = props.wide, L = props.L, idx = props.idx || {};
  var [now, setNow] = useState(Date.now());
  useEffect(function(){ var t = setInterval(function(){ setNow(Date.now()); }, 1000); return function(){ clearInterval(t); }; }, []);
  var st = stripState(props.open, props.ts, now);
  var dot = st == "live" ? c.up : (st == "delayed" ? c.gold : c.down);
  var cell = function(key, label, invert){
    var q = idx[key];
    var has = q && isNum(q.ltp);
    var pts = has && isNum(q.prevClose) && q.prevClose > 0 ? q.ltp - q.prevClose : null;
    var pc = has && isNum(q.chgPct) ? q.chgPct : null;
    var mv = pc != null ? pc : pts;
    var col = mv == null || mv == 0 ? MT.T2 : ((mv > 0) != !!invert ? c.up : c.down);
    var arrow = mv == null || mv == 0 ? "" : (mv > 0 ? "\u25b2" : "\u25bc");
    return (
      <div key={key} data-testid={"mood-strip-" + key} style={{minWidth:0,display:wide ? "flex" : "block",alignItems:"baseline",gap:6,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>
        <span style={{fontSize:11.5,fontWeight:800,color:MT.T3}}>{label}</span>
        <div style={{display:wide ? "inline" : "block",fontSize:wide ? 15 : 14.5,fontWeight:900,color:MT.T1,overflow:"hidden",textOverflow:"ellipsis"}}>{has ? fmt2(q.ltp) : "--"}</div>
        <div style={{display:wide ? "inline" : "block",fontSize:12,fontWeight:800,color:col}}>
          {arrow}{pts != null ? fmt2(Math.abs(pts)) : ""}{wide && pc != null ? " (" + (pc > 0 ? "+" : "") + pc.toFixed(2) + "%)" : ""}
        </div>
        {!wide && pc != null ? <div style={{fontSize:12,fontWeight:800,color:col}}>{"(" + (pc > 0 ? "+" : "") + pc.toFixed(2) + "%)"}</div> : null}
      </div>
    );
  };
  return (
    <div data-testid="mood-strip" style={{display:"flex",alignItems:wide ? "center" : "stretch",flexDirection:wide ? "row" : "column",gap:wide ? 22 : 4,background:MT.CARD,border:"1px solid " + MT.BD,borderRadius:12,padding:wide ? "6px 14px" : "7px 12px",boxSizing:"border-box"}}>
      <div style={{display:"grid",gridTemplateColumns:wide ? "auto auto auto" : "repeat(3, minmax(0, 1fr))",columnGap:wide ? 26 : 8,minWidth:0}}>
        {cell("NIFTY", "NIFTY")}{cell("BANKNIFTY", "BANKNIFTY")}{cell("VIX", "VIX", true)}
      </div>
      <div data-testid="mood-updated" data-state={st} style={{display:"flex",alignItems:"center",gap:6,fontSize:12,fontWeight:700,color:MT.T2,marginLeft:wide ? "auto" : 0,whiteSpace:"nowrap"}}>
        <span style={{width:7,height:7,borderRadius:4,background:dot,flexShrink:0}}/>
        <span style={{color:dot,fontWeight:900}}>{mtx(L, st)}</span>
        <span>{"\u2022"} {ageText(L, props.ts, now)}</span>
      </div>
    </div>
  );
}

export function VerdictCard(props){
  var MT = props.MT, c = props.c, wide = props.wide, m = props.mood, tr = props.trend, L = props.L, v = props.v;
  var col = m ? (m.tone == "down" ? c.down : (m.tone == "up" ? c.up : c.gold)) : MT.T2;
  var half = function(label, body){
    return <div style={{flex:1,minWidth:0}}><div style={{fontSize:12.5,fontWeight:800,color:MT.T2}}>{label}</div>{body}</div>;
  };
  var line = v ? mtx(L, v.key) + (v.turn ? " " + mtx(L, v.turn, { e:v.e }) : "") : null;
  return (
    <Card id="mood-verdict" title={mtx(L, "verdict")} MT={MT} wide={wide}>
      <div style={{display:"flex",gap:12,alignItems:"stretch"}}>
        {half(mtx(L, "today_mood"), m ? (
          <div style={{display:"flex",alignItems:"baseline",gap:6,flexWrap:"wrap"}}>
            <span data-testid="mood-score" style={{fontSize:wide ? 36 : 34,fontWeight:900,lineHeight:1.05,color:col,fontVariantNumeric:"tabular-nums",letterSpacing:-1}}>{m.score}<span style={{fontSize:14,fontWeight:800,color:MT.T3}}>/100</span></span>
            <span data-testid="mood-word" style={{fontSize:17,fontWeight:900,color:col}}>{mtx(L, "w_" + m.wordKey)}</span>
          </div>) : <Wait MT={MT} L={L}/>)}
        <div aria-hidden="true" style={{width:1,background:MT.BD}}/>
        {half(mtx(L, "daily_trend"), tr ? (
          <div data-testid="mood-trend" style={{fontSize:wide ? 26 : 24,fontWeight:900,lineHeight:1.2,color:toneCol(c, MT, tr.tone)}}>{mtx(L, "t_" + tr.key)}</div>) : <Wait MT={MT} L={L}/>)}
      </div>
      {line ? <div data-testid="mood-verdict-line" style={{fontSize:13.5,fontWeight:700,color:MT.T1,lineHeight:1.35,marginTop:6,paddingTop:6,borderTop:"1px solid " + MT.BD}}>{line}</div> : null}
    </Card>
  );
}

// One reason: dot, name, value, and its meaning. When the meaning does not fit on the same line
// it moves to the next line in full (Dec 30: no "..." cuts).
function ReasonRow(props){
  var MT = props.MT, c = props.c, r = props.r, L = props.L;
  var col = r.missing ? MT.T3 : toneCol(c, MT, r.tone);
  var val = r.missing ? "--" : (r.key == "bank" ? r.pct : r.value + (r.pct && r.key != "fii" ? " " + r.pct : ""));
  var note = r.missing ? mtx(L, "no_data") : mtx(L, "r_" + r.key + "_" + (r.dir || "flat"));
  return (
    <div data-testid="mood-reason-row" data-key={r.key} data-tone={r.tone}
      style={{display:"flex",flexWrap:"wrap",alignItems:"baseline",columnGap:7,rowGap:1,padding:"5px 0",borderTop:"1px solid " + MT.BD,fontVariantNumeric:"tabular-nums"}}>
      <span style={{display:"inline-flex",alignItems:"baseline",gap:7,whiteSpace:"nowrap"}}>
        <span aria-hidden="true" style={{width:8,height:8,borderRadius:4,background:col,alignSelf:"center"}}/>
        <b style={{fontSize:13.5,color:MT.T1}}>{r.name}</b>
        <span style={{fontSize:13,fontWeight:800,color:col}}>{val}</span>
      </span>
      <span style={{flex:"1 1 auto",minWidth:0,fontSize:12.5,fontWeight:600,color:MT.T2,lineHeight:1.3,paddingLeft:0}}>{note}</span>
    </div>
  );
}

export function ReasonsCard(props){
  var MT = props.MT, c = props.c, wide = props.wide, v = props.view, L = props.L;
  var row = function(r){ return <ReasonRow key={r.key} r={r} MT={MT} c={c} L={L}/>; };
  return (
    <Card id="mood-reasons" title={mtx(L, props.titleKey)} MT={MT} wide={wide}>
      {!v || (!v.main.length && !v.other.length) ? <Wait MT={MT} L={L}/> : v.main.map(row)}
      {v && v.other.length ? <div data-testid="mood-reasons-other" style={{fontSize:12.5,fontWeight:900,color:MT.T2,letterSpacing:0.3,margin:"6px 0 0"}}>{mtx(L, v.otherKey)}</div> : null}
      {v && v.other.length ? v.other.map(row) : null}
    </Card>
  );
}

// Market news only, up to 3. The meaning line shows once per tag, so it is never repeated.
export function NewsImpactCard(props){
  var MT = props.MT, wide = props.wide, list = props.list || [], L = props.L, seen = {};
  if(!list.length) return null;
  return (
    <Card id="mood-news" title={mtx(L, "news")} MT={MT} wide={wide}>
      {list.map(function(x, i){
        var n = x.n, first = !seen[x.tag];
        seen[x.tag] = 1;
        var meta = (n.time ? n.time + " - " : "") + fullSource(n.source);
        return (
          <div key={(n.link || n.title) + i} data-testid="mood-news-row" role="button" tabIndex={0}
            onClick={function(){ if(n.link) openStory(n.link); }} onKeyDown={function(e){ if(e.key == "Enter" && n.link) openStory(n.link); }}
            style={{padding:"5px 0",borderTop:i ? "1px solid " + MT.BD : "none",cursor:n.link ? "pointer" : "default"}}>
            <div style={{display:"flex",gap:8,alignItems:"baseline",minWidth:0}}>
              <span data-testid="mood-news-tag" style={{flex:"0 0 auto",fontSize:11,fontWeight:900,color:props.c.blue,border:"1px solid " + props.c.blue,borderRadius:5,padding:"0 5px"}}>{x.tag}</span>
              <span style={wide ? {fontSize:13.5,fontWeight:800,color:MT.T1,lineHeight:1.3,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden",minWidth:0} : {fontSize:13.5,fontWeight:800,color:MT.T1,lineHeight:1.3,minWidth:0,overflowWrap:"anywhere"}}>{n.title}</span>
            </div>
            <div style={wide ? {fontSize:12,fontWeight:600,color:MT.T2,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"} : {fontSize:12,fontWeight:600,color:MT.T2,marginTop:2,lineHeight:1.35}}>
              {first ? <span data-testid="mood-news-line">{mtx(L, "n_" + x.tag)} </span> : null}<span style={{color:MT.T3}}>{meta}</span>
            </div>
          </div>
        );
      })}
    </Card>
  );
}

// Key Levels Today with Sectors + Breadth under it, in one card. A price below the lower level
// puts the dot outside the bar on the left in red ("Down case triggered"); above the upper level,
// outside on the right in green. Distances are plain positive points.
export function LevelsSectorsCard(props){
  var MT = props.MT, c = props.c, wide = props.wide, Lv = props.levels, L = props.L;
  var b = props.breadth, secs = (props.sectors || []).filter(function(s){ return s && isNum(s.chgPct); });
  var sorted = secs.slice().sort(function(a, x){ return x.chgPct - a.chgPct; });
  var tot = b ? b.adv + b.dec : 0;
  var out = Lv && Lv.state != "inside";
  var dotCol = !Lv ? c.blue : (Lv.state == "below" ? c.down : (Lv.state == "above" ? c.up : c.blue));
  var dotLeft = !Lv ? "0" : (Lv.state == "below" ? "-22px" : (Lv.state == "above" ? "calc(100% + 6px)" : "clamp(0px, calc(" + Lv.pos + "% - 8px), calc(100% - 16px))"));
  var upTxt = !Lv ? "" : (Lv.state == "above" ? mtx(L, "p_above_upper", { n:Lv.upPts }) : (Lv.state == "below" ? mtx(L, "p_away", { n:Lv.upPts }) : mtx(L, "p_above", { n:Lv.upPts })));
  var dnTxt = !Lv ? "" : (Lv.state == "below" ? mtx(L, "p_below_lower", { n:Lv.downPts }) : (Lv.state == "above" ? mtx(L, "p_away", { n:Lv.downPts }) : mtx(L, "p_below", { n:Lv.downPts })));
  var lineTxt = !Lv ? "" : (Lv.state == "below" ? mtx(L, "l_below", { n:Lv.downPts, d:fmt(Lv.down) }) : (Lv.state == "above" ? mtx(L, "l_above", { n:Lv.upPts, u:fmt(Lv.up) }) : mtx(L, "l_inside", { u:fmt(Lv.up), d:fmt(Lv.down) })));
  var num = function(lbl, v, pts, id, align){
    return (
      <div style={{textAlign:align,minWidth:0}}>
        <div style={{fontSize:11.5,fontWeight:700,color:MT.T3}}>{lbl}</div>
        <div data-testid={"mood-level-" + id} style={{fontSize:18,fontWeight:900,color:MT.T1}}>{v}</div>
        {pts ? <div data-testid={"mood-level-" + id + "-pts"} style={{fontSize:12,fontWeight:700,color:MT.T2}}>{pts}</div> : null}
      </div>
    );
  };
  // Phone: one level per line - name on the left, the number and its distance on the right.
  var row = function(lbl, v, pts, id, col){
    return (
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:10,padding:"3px 0",borderTop:id == "up" ? "none" : "1px solid " + MT.BD}}>
        <span style={{fontSize:12.5,fontWeight:700,color:MT.T3,flexShrink:0}}>{lbl}</span>
        <span style={{textAlign:"right",minWidth:0}}>
          <b data-testid={"mood-level-" + id} style={{fontSize:17,fontWeight:900,color:col}}>{v}</b>
          {pts ? <span data-testid={"mood-level-" + id + "-pts"} style={{fontSize:12,fontWeight:700,color:MT.T2}}> {pts}</span> : null}
        </span>
      </div>
    );
  };
  return (
    <Card id="mood-levels" title={mtx(L, "levels")} MT={MT} wide={wide} right={mtx(L, "daily_lv")}>
      {!Lv ? <Wait MT={MT} L={L}/> : (
        <div data-testid="mood-levels-body" data-state={Lv.state}>
          {out ? <div data-testid="mood-level-badge" style={{display:"inline-block",fontSize:12.5,fontWeight:900,color:"#fff",background:dotCol,borderRadius:6,padding:"1px 8px",marginBottom:4}}>{mtx(L, Lv.state == "below" ? "trig_down" : "trig_up")}</div> : null}
          {wide ? (
          <div style={{display:"grid",gridTemplateColumns:"1fr auto 1fr",alignItems:"end",gap:8,fontVariantNumeric:"tabular-nums"}}>
            {num(mtx(L, "lower"), fmt(Lv.down), dnTxt, "down", "left")}
            <div style={{textAlign:"center"}}><div style={{fontSize:11.5,fontWeight:700,color:MT.T3}}>{mtx(L, "nifty_now")}</div><div data-testid="mood-level-now" style={{fontSize:18,fontWeight:900,color:out ? dotCol : c.blue}}>{fmt(Lv.price)}</div></div>
            {num(mtx(L, "upper"), fmt(Lv.up), upTxt, "up", "right")}
          </div>) : (
          <div data-testid="mood-level-rows" style={{fontVariantNumeric:"tabular-nums"}}>
            {row(mtx(L, "upper"), fmt(Lv.up), upTxt, "up", MT.T1)}
            {row(mtx(L, "nifty_now"), fmt(Lv.price), "", "now", out ? dotCol : c.blue)}
            {row(mtx(L, "lower"), fmt(Lv.down), dnTxt, "down", MT.T1)}
          </div>)}
          <div aria-hidden="true" style={{position:"relative",height:7,borderRadius:4,background:MT.BD,margin:"7px 24px 3px"}}>
            <span data-testid="mood-level-dot" style={{position:"absolute",top:-4,left:dotLeft,width:15,height:15,borderRadius:8,background:dotCol,border:"3px solid " + MT.CARD,boxSizing:"border-box"}}/>
          </div>
          <div data-testid="mood-level-line" style={{fontSize:13,fontWeight:700,color:out ? dotCol : MT.T1,lineHeight:1.35,marginTop:3}}>{lineTxt}</div>
        </div>
      )}
      <div data-testid="mood-sectors" style={{borderTop:"1px solid " + MT.BD,marginTop:7,paddingTop:6}}>
        <div style={{fontSize:13,fontWeight:900,color:MT.T1,marginBottom:4}}>{mtx(L, "secb")}</div>
        {b && tot > 0 ? (
          <div data-testid="mood-breadth">
            <div style={{display:"flex",justifyContent:"space-between",fontSize:13,fontWeight:800,fontVariantNumeric:"tabular-nums"}}>
              <span style={{color:c.up}}>{mtx(L, "n_up", { n:b.adv })}</span><span style={{color:MT.T3,fontWeight:600,fontSize:11.5}}>{mtx(L, "caps50")}</span><span style={{color:c.down}}>{mtx(L, "n_down", { n:b.dec })}</span>
            </div>
            <div aria-hidden="true" style={{display:"flex",height:8,borderRadius:4,overflow:"hidden",marginTop:3,background:MT.BD}}>
              <span style={{width:(b.adv / tot * 100) + "%",background:c.up}}/><span style={{width:(b.dec / tot * 100) + "%",background:c.down}}/>
            </div>
          </div>
        ) : null}
        {sorted.length ? (
          <div data-testid="mood-sector-list" style={{display:"grid",gridTemplateColumns:wide ? "repeat(6, minmax(0, 1fr))" : "repeat(3, minmax(0, 1fr))",gap:5,marginTop:b ? 6 : 0}}>
            {sorted.map(function(s){
              var col = s.chgPct > 0 ? c.up : (s.chgPct < 0 ? c.down : MT.T2);
              return (
                <div key={s.name} style={{border:"1px solid " + MT.BD,borderRadius:7,padding:"2px 7px",fontVariantNumeric:"tabular-nums",minWidth:0}}>
                  <div style={{fontSize:12,fontWeight:800,color:MT.T1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{s.name}</div>
                  <div style={{fontSize:12.5,fontWeight:800,color:col}}>{(s.chgPct > 0 ? "+" : "") + s.chgPct.toFixed(2)}%</div>
                </div>
              );
            })}
          </div>
        ) : null}
        {!sorted.length && !(b && tot > 0) ? <Wait MT={MT} L={L}/> : null}
      </div>
    </Card>
  );
}
