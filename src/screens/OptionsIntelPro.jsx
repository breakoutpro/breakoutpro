import { useState, useEffect } from "react";
import { useAcademyProgress } from "../hooks/useAcademyProgress";
import { useResponsive } from "../hooks/useResponsive";
import { useDensity } from "../theme/density";
import { GREEKS, STRATEGY_CARDS, MAX_PAIN_SAMPLE, QUIZ_QUESTIONS } from "./OptionsIntelProData";
import { useTheme } from "../theme/ThemeProvider";
import { t, useLang } from "../i18n/translations";
import OptionsLiveAnalytics from "./options/OptionsLiveAnalytics";
import PayoffAnalyzer from "./options/PayoffAnalyzer";
import ChainPreview from "./options/ChainPreview";
import FullScreenBar from "../components/FullScreenBar";

// BreakoutPro - OptionsIntelPro.jsx
// Options Intelligence Pro. Live OI buildup / Max Pain / PCR and the payoff analyzer
// read the real option chain (screens/options). The other sections are offline. No fake
// market data - every number shown is either static educational content
// or computed live from the user's own entered practice values using a
// standard, simplified Black-Scholes-style approximation (real math, not
// a live feed). Reuses useAcademyProgress() directly - same hook, same
// storage keys as the rest of Trading Academy, not a second system.
// Rules: no backtick, no triple-equals, ASCII only.

var CARD="#1B2230",BD="#2A3447";
var T1="#FFFFFF",T2="#A0A7B4",T3="#5B6472",BLUE="#3B82F6",UP="#22C55E",R="#EF4444",WARN="#F97316";

// Standard normal CDF approximation (Abramowitz & Stegun 26.2.17) - a
// well-known, deterministic numerical formula, not a fabricated shortcut.
function normCdf(x){
  var t = 1/(1+0.2316419*Math.abs(x));
  var d = 0.3989423*Math.exp(-x*x/2);
  var p = d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));
  return x>=0 ? 1-p : p;
}
function normPdf(x){ return 0.3989423*Math.exp(-x*x/2); }

function bsApprox(spot, strike, iv, days, isCall){
  var S = parseFloat(spot), K = parseFloat(strike), sigma = parseFloat(iv)/100, T = parseFloat(days)/365;
  if(!S || !K || !sigma || !T || S<=0 || K<=0 || sigma<=0 || T<=0) return null;
  var d1 = (Math.log(S/K) + 0.5*sigma*sigma*T) / (sigma*Math.sqrt(T));
  var delta = isCall ? normCdf(d1) : normCdf(d1)-1;
  var vega = S*Math.sqrt(T)*normPdf(d1) / 100;
  var thetaApprox = -(S*normPdf(d1)*sigma) / (2*Math.sqrt(T)) / 365;
  return { delta:delta, vega:vega, thetaPerDay:thetaApprox };
}

function inputStyle(){
  return {width:"100%",background:CARD,border:"1px solid "+BD,borderRadius:9,padding:"8px 12px",color:T1,fontSize:12,fontFamily:"inherit",boxSizing:"border-box",marginBottom:12};
}
function labelStyle(){
  return {fontSize:12,color:T2,fontWeight:700,display:"block",marginBottom:4};
}

var SECTIONS = [
  { id:"live", label:"Live OI Buildup, Max Pain & PCR", ic:"&#128994;" },
  { id:"payoff", label:"Strategy Payoff Analyzer", ic:"&#128208;" },
  { id:"greeks", label:"Option Greeks Learning", ic:"&#128218;" },
  { id:"simulator", label:"Greeks Simulator", ic:"&#128200;" },
  { id:"maxpain", label:"Max Pain Learning", ic:"&#127919;" },
  { id:"pcr", label:"PCR Learning & Calculator", ic:"&#128202;" },
  { id:"ivcrush", label:"IV Crush Simulator", ic:"&#128165;" },
  { id:"walls", label:"Call Wall / Put Wall", ic:"&#128257;" },
  { id:"oibuilder", label:"Open Interest Builder", ic:"&#128736;" },
  { id:"strategies", label:"Expiry Strategy Cards", ic:"&#128196;" },
  { id:"quiz", label:"Mini Quiz (10 Questions)", ic:"&#10067;" }
];

// Dec 23 (his ask): live actionable tools stay front and center; every learning simulator
// (sample or practice data only) is grouped under ONE "Learning Lab" tab.
var LIVE_IDS = ["live", "payoff"];
// App screens opened from the Live Tools list (Range Intelligence, Breakouts), via props.onOpenTool.
var LIVE_LINKS = [
  { tab:"rangeintel", label:"Range Intelligence", ic:"&#128207;" },
  { tab:"breakoutscan", label:"Breakouts", ic:"&#128640;" }
];

export default function OptionsIntelPro(props){

  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  CARD=theme.c.card; BD=theme.c.border;
  T1=theme.c.text1; T2=theme.c.text2; T3=theme.c.text3; BLUE=theme.c.blue; UP=theme.c.up; R=theme.c.down; T2=theme.c.text2;
  useLang();
  var onBack = props.onBack || function(){};
  var onOpenLiveChain = props.onOpenLiveChain || null;
  var progress = useAcademyProgress(); // same hook/storage as the rest of Academy
  var responsive = useResponsive();
  var D = useDensity();
  var [section, setSection] = useState(props.initialSection || null);
  var [liveSym, setLiveSym] = useState("NIFTY");
  var [hubTab, setHubTab] = useState("live");
  // Dec 23: the app shows an Options tool full screen (no header, ticker or tabs); the hub keeps them.
  var onSectionChange = props.onSectionChange;
  useEffect(function(){ if(onSectionChange) onSectionChange(section); }, [section]);

  if(!section){
    var quizDone = progress.isComplete("oip_quiz");
    var rowPad = responsive.isMobile ? "11px 12px" : "10px 14px";
    var row = function(key, ic, label, onClick, right){
      return (
        <div key={key} onClick={onClick} style={{background:CARD,border:"1px solid "+BD,borderRadius:10,padding:rowPad,cursor:"pointer",minWidth:0,display:"flex",justifyContent:"space-between",alignItems:"center",gap:10}}>
          <div style={{display:"flex",alignItems:"center",gap:10,minWidth:0}}>
            <span style={{fontSize:15,flexShrink:0}} dangerouslySetInnerHTML={{__html:ic}}/>
            <span style={{fontSize:13,fontWeight:700,color:T1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{label}</span>
          </div>
          {right || <span style={{color:T3,fontSize:16,flexShrink:0}}>&#8250;</span>}
        </div>
      );
    };
    var grid = {display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(min(100%, 320px), 1fr))",gap:6};
    var tabBtn = function(on){ return {flex:1,height:34,background:on?theme.c.blueSoft:"transparent",border:"1px solid "+(on?BLUE:BD),borderRadius:8,color:on?BLUE:T2,fontSize:13,fontWeight:on?800:600,cursor:"pointer",fontFamily:"inherit"}; };
    var wideHub = responsive.winW >= 1024;
    var liveSections = SECTIONS.filter(function(s){ return LIVE_IDS.indexOf(s.id) >= 0; });
    var labSections = SECTIONS.filter(function(s){ return LIVE_IDS.indexOf(s.id) < 0; });
    return (
      <div style={{background:theme.c.bg,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:24}}>
        <FullScreenBar title="Options Intelligence Pro" onBack={onBack}/>
        <div style={{padding:responsive.isMobile?"8px 8px":"10px 12px"}}>
          <div role="tablist" style={{display:"flex",gap:6,marginBottom:8}}>
            <button role="tab" aria-selected={hubTab=="live"} onClick={function(){setHubTab("live");}} style={tabBtn(hubTab=="live")}>Live Tools</button>
            <button role="tab" aria-selected={hubTab=="lab"} onClick={function(){setHubTab("lab");}} style={tabBtn(hubTab=="lab")}>Learning Lab</button>
          </div>
          {hubTab=="live" && wideHub ? (
            <div data-testid="options-dashboard">
              {/* Dec 23 audit (his ask): laptop / desktop Live Tools is a 2-column dashboard, not 5 thin rows.
                  Left: live OI buildup, Max Pain and PCR. Right: strategy payoff + option chain preview. */}
              <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
                {props.onOpenTool ? LIVE_LINKS.map(function(l){ return <button key={l.tab} onClick={function(){ props.onOpenTool(l.tab); }} style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"6px 12px",color:T1,fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}><span dangerouslySetInnerHTML={{__html:l.ic}}/> {l.label}</button>; }) : null}
              </div>
              <div style={{display:"grid",gridTemplateColumns:"minmax(0, 1fr) minmax(0, 1fr)",gap:12,alignItems:"start"}}>
                <div style={{minWidth:0}}><OptionsLiveAnalytics sym={liveSym} setSym={setLiveSym} onPayoff={function(){setSection("payoff");}}/></div>
                <div style={{minWidth:0,display:"flex",flexDirection:"column",gap:12}}>
                  <div style={{background:CARD,border:"1px solid "+BD,borderRadius:12,padding:12,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:900,color:T1,marginBottom:8}}>{t("opt.m.payoff", "Strategy Payoff Analyzer")}</div>
                    <PayoffAnalyzer sym={liveSym} setSym={setLiveSym}/>
                  </div>
                  <ChainPreview sym={liveSym} onOpenChain={onOpenLiveChain}/>
                </div>
              </div>
            </div>
          ) : hubTab=="live" ? (
            <div style={grid}>
              {onOpenLiveChain ? row("chain", "&#128994;", t("opt.live_chain"), onOpenLiveChain) : null}
              {liveSections.map(function(s){ return row(s.id, s.ic, t("opt.m."+s.id, s.label), function(){setSection(s.id);}); })}
              {props.onOpenTool ? LIVE_LINKS.map(function(l){ return row(l.tab, l.ic, l.label, function(){ props.onOpenTool(l.tab); }); }) : null}
            </div>
          ) : (
            <div style={grid}>
              {labSections.map(function(s){
                var right = s.id=="quiz" && quizDone ? <span style={{fontSize:11,fontWeight:700,color:BLUE,flexShrink:0}}>{t("opt.completed")}</span> : null;
                return row(s.id, s.ic, t("opt.m."+s.id, s.label), function(){setSection(s.id);}, right);
              })}
            </div>
          )}
          {/* No disclaimer box here: the one SEBI disclaimer line is the app footer. */}
        </div>
      </div>
    );
  }

  return (
    <div style={{background:theme.c.bg,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:24}}>
      <FullScreenBar title={t("opt.m."+section, SECTIONS.filter(function(s){return s.id==section;})[0].label)} sub={LIVE_IDS.indexOf(section) < 0 ? "Learning Lab" : null}
        onBack={function(){ if(LIVE_IDS.indexOf(section) < 0) setHubTab("lab"); setSection(null); }}/>
      <div style={{padding:responsive.isMobile?"8px 8px":"10px 12px"}}>
        {section=="live" ? <OptionsLiveAnalytics sym={liveSym} setSym={setLiveSym} onPayoff={function(){setSection("payoff");}}/> : null}
        {section=="payoff" ? <PayoffAnalyzer sym={liveSym} setSym={setLiveSym}/> : null}
        {section=="greeks" ? <GreeksLearning/> : null}
        {section=="simulator" ? <GreeksSimulator/> : null}
        {section=="maxpain" ? <MaxPainLearning/> : null}
        {section=="pcr" ? <PCRLearning/> : null}
        {section=="ivcrush" ? <IVCrushSimulator/> : null}
        {section=="walls" ? <CallPutWalls/> : null}
        {section=="oibuilder" ? <OIBuilder/> : null}
        {section=="strategies" ? <StrategyCards/> : null}
        {section=="quiz" ? <MiniQuiz progress={progress}/> : null}
      </div>
    </div>
  );
}

function GreeksLearning(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  T1=theme.c.text1;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, CARD = theme.c.card, T3 = theme.c.text3;

  var [openId, setOpenId] = useState(GREEKS[0].id);
  return (
    <div>
      {GREEKS.map(function(g){
        var open = openId==g.id;
        return (
          <div key={g.id} style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16,marginBottom:12}}>
            <div onClick={function(){setOpenId(open?null:g.id);}} style={{display:"flex",justifyContent:"space-between",cursor:"pointer"}}>
              <span style={{fontSize:14,fontWeight:800,color:T1}}>{g.name}</span>
              <span style={{color:T3}}>{open?"\u2212":"+"}</span>
            </div>
            {open ? (
              <div style={{marginTop:12}}>
                <Field label="Definition" text={g.definition}/>
                <Field label="How it behaves" text={g.behavior}/>
                <Field label="Example" text={g.example}/>
                <Field label="Common mistakes" text={g.mistakes}/>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
function Field(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var T2 = theme.c.text2; T1=theme.c.text1;

  return (
    <div style={{marginBottom:8}}>
      <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:4}}>{t("opt.f."+props.label, props.label).toUpperCase()}</div>
      <div style={{fontSize:12,color:T1,lineHeight:1.6}}>{props.text}</div>
    </div>
  );
}

function GreeksSimulator(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, BLUE = theme.c.blue, CARD = theme.c.card, T2 = theme.c.text2, T3 = theme.c.text3;

  var [spot,setSpot]=useState("100");
  var [strike,setStrike]=useState("100");
  var [premium,setPremium]=useState("3");
  var [days,setDays]=useState("30");
  var [iv,setIv]=useState("20");
  var [isCall,setIsCall]=useState(true);

  var r = bsApprox(spot,strike,iv,days,isCall);

  return (
    <div>
      <div style={{fontSize:12,color:T3,marginBottom:16,lineHeight:1.5}}>Enter practice values below. This uses a standard simplified approximation formula for educational illustration only - never a live or guaranteed value.</div>
      <label style={labelStyle()}>{t("opt.l.spot")}</label>
      <input style={inputStyle()} type="number" value={spot} onChange={function(e){setSpot(e.target.value);}}/>
      <label style={labelStyle()}>{t("opt.l.strike")}</label>
      <input style={inputStyle()} type="number" value={strike} onChange={function(e){setStrike(e.target.value);}}/>
      <label style={labelStyle()}>{t("opt.l.premium")}</label>
      <input style={inputStyle()} type="number" value={premium} onChange={function(e){setPremium(e.target.value);}}/>
      <label style={labelStyle()}>{t("opt.l.days")}</label>
      <input style={inputStyle()} type="number" value={days} onChange={function(e){setDays(e.target.value);}}/>
      <label style={labelStyle()}>{t("opt.l.iv")}</label>
      <input style={inputStyle()} type="number" value={iv} onChange={function(e){setIv(e.target.value);}}/>
      <div style={{display:"flex",gap:8,marginBottom:12}}>
        <button onClick={function(){setIsCall(true);}} style={{flex:1,background:isCall?BLUE:"transparent",border:"1px solid "+(isCall?BLUE:BD),borderRadius:9,padding:8,color:isCall?"#fff":T2,fontWeight:700,fontSize:12,cursor:"pointer",fontFamily:"inherit",minHeight:44}}>{t("opt.call")}</button>
        <button onClick={function(){setIsCall(false);}} style={{flex:1,background:!isCall?BLUE:"transparent",border:"1px solid "+(!isCall?BLUE:BD),borderRadius:9,padding:8,color:!isCall?"#fff":T2,fontWeight:700,fontSize:12,cursor:"pointer",fontFamily:"inherit",minHeight:44}}>{t("opt.put")}</button>
      </div>

      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16}}>
        <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:12}}>{t("opt.impact")}</div>
        {r ? (
          <div>
            <Row label={t("opt.r.delta")} value={r.delta.toFixed(3)}/>
            <Row label={t("opt.r.vega")} value={r.vega.toFixed(3)}/>
            <Row label={t("opt.r.theta")} value={r.thetaPerDay.toFixed(3)} last={true}/>
          </div>
        ) : <div style={{fontSize:12,color:T3}}>{t("opt.enter_valid")}</div>}
      </div>
    </div>
  );
}
function Row(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  T1=theme.c.text1;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, T2 = theme.c.text2;

  return (
    <div style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:props.last?"none":"1px solid "+BD}}>
      <span style={{fontSize:12,color:T2}}>{props.label}</span>
      <span style={{fontSize:12,fontWeight:700,color:T1}}>{props.value}</span>
    </div>
  );
}

function computeMaxPain(strikes){
  var candidates = strikes.map(function(row){ return row.strike; });
  var best = null, bestPain = Infinity;
  candidates.forEach(function(candidate){
    var totalPayout = 0;
    strikes.forEach(function(row){
      if(candidate>row.strike) totalPayout += (candidate-row.strike)*row.callOI;
      if(candidate<row.strike) totalPayout += (row.strike-candidate)*row.putOI;
    });
    if(totalPayout<bestPain){ bestPain=totalPayout; best=candidate; }
  });
  return best;
}

function MaxPainLearning(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  T1=theme.c.text1;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, CARD = theme.c.card, T2 = theme.c.text2, T3 = theme.c.text3, T2=theme.c.text2;

  var maxPainStrike = computeMaxPain(MAX_PAIN_SAMPLE.strikes);
  return (
    <div>
      <Field label="Definition" text="Max Pain is an educational concept describing the strike price at which option writers, as a group, would face the smallest total payout obligation at expiry - it is not a guaranteed price target."/>
      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16,marginTop:12}}>
        <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>{MAX_PAIN_SAMPLE.label.toUpperCase()}</div>
        {MAX_PAIN_SAMPLE.strikes.map(function(row){
          return (
            <div key={row.strike} style={{display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:"1px solid "+BD}}>
              <span style={{fontSize:12,color:T2}}>Strike {row.strike}</span>
              <span style={{fontSize:12,color:T3}}>Call OI {row.callOI} &#8226; Put OI {row.putOI}</span>
            </div>
          );
        })}
        <div style={{marginTop:12,fontSize:12,fontWeight:700,color:T1}}>Computed Max Pain strike (from this example only): {maxPainStrike}</div>
      </div>
    </div>
  );
}

function PCRLearning(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  T1=theme.c.text1;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, CARD = theme.c.card, T2 = theme.c.text2;

  var [putVal,setPutVal]=useState("");
  var [callVal,setCallVal]=useState("");
  var p = parseFloat(putVal), c = parseFloat(callVal);
  var pcr = (p>0 && c>0) ? (p/c) : null;
  return (
    <div>
      <Field label="Definition" text="Put Call Ratio (PCR) is calculated as Put OI (or volume) divided by Call OI (or volume). It is an observational sentiment gauge some chart readers watch, never a guaranteed signal."/>
      <div style={{marginTop:12}}>
        <label style={labelStyle()}>{t("opt.pcr_put")}</label>
        <input style={inputStyle()} type="number" value={putVal} onChange={function(e){setPutVal(e.target.value);}}/>
        <label style={labelStyle()}>{t("opt.pcr_call")}</label>
        <input style={inputStyle()} type="number" value={callVal} onChange={function(e){setCallVal(e.target.value);}}/>
      </div>
      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16}}>
        <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>{t("opt.your_pcr")}</div>
        <div style={{fontSize:18,fontWeight:800,color:T1}}>{pcr!=null?pcr.toFixed(2):"--"}</div>
      </div>
    </div>
  );
}

function IVCrushSimulator(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  R=theme.c.down; T1=theme.c.text1; UP=theme.c.up;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, CARD = theme.c.card, T2 = theme.c.text2;

  var [before,setBefore]=useState("35");
  var [after,setAfter]=useState("18");
  var [spot,setSpot]=useState("100");
  var [strike,setStrike]=useState("100");
  var [days,setDays]=useState("5");

  var b = parseFloat(before), a = parseFloat(after);
  var r1 = bsApprox(spot,strike,before,days,true);
  var impact = (r1 && isFinite(a) && isFinite(b)) ? r1.vega*(a-b) : null;

  return (
    <div>
      <Field label="Definition" text="IV Crush describes a sharp drop in implied volatility, often right after a known event like earnings, which can reduce an option's premium even if the underlying price barely moves."/>
      <label style={labelStyle()}>{t("opt.iv_before")}</label>
      <input style={inputStyle()} type="number" value={before} onChange={function(e){setBefore(e.target.value);}}/>
      <label style={labelStyle()}>{t("opt.iv_after")}</label>
      <input style={inputStyle()} type="number" value={after} onChange={function(e){setAfter(e.target.value);}}/>
      <label style={labelStyle()}>{t("opt.spot_practice")}</label>
      <input style={inputStyle()} type="number" value={spot} onChange={function(e){setSpot(e.target.value);}}/>
      <label style={labelStyle()}>{t("opt.strike_practice")}</label>
      <input style={inputStyle()} type="number" value={strike} onChange={function(e){setStrike(e.target.value);}}/>
      <label style={labelStyle()}>{t("opt.l.days")}</label>
      <input style={inputStyle()} type="number" value={days} onChange={function(e){setDays(e.target.value);}}/>
      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16}}>
        <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>{t("opt.premium_impact")}</div>
        <div style={{fontSize:16,fontWeight:800,color:impact!=null?(impact>=0?UP:R):T1}}>{impact!=null?(impact>=0?"+":"")+impact.toFixed(3):"--"}</div>
      </div>
    </div>
  );
}

function CallPutWalls(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  T2=theme.c.text2; 
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, CARD = theme.c.card, T2=theme.c.text2;

  var strikes = MAX_PAIN_SAMPLE.strikes;
  var callWall = strikes.reduce(function(a,b){ return b.callOI>a.callOI?b:a; });
  var putWall = strikes.reduce(function(a,b){ return b.putOI>a.putOI?b:a; });
  return (
    <div>
      <Field label="Definition" text="A Call Wall is the strike with unusually high call open interest, sometimes studied as an area of potential resistance-side interest. A Put Wall is the strike with unusually high put open interest, sometimes studied as an area of potential support-side interest. Neither is a guarantee."/>
      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16,marginTop:12}}>
        <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>{MAX_PAIN_SAMPLE.label.toUpperCase()}</div>
        <Row label={t("opt.w.call")} value={t("opt.strike_n",{n:callWall.strike})}/>
        <Row label={t("opt.w.put")} value={t("opt.strike_n",{n:putWall.strike})} last={true}/>
      </div>
    </div>
  );
}

function OIBuilder(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, CARD = theme.c.card, T2 = theme.c.text2, T3 = theme.c.text3;

  var [rows,setRows]=useState([{strike:"",callOI:"",putOI:""}]);
  function updateRow(i,field,val){
    setRows(function(prev){
      var next = prev.slice();
      next[i] = Object.assign({}, next[i]);
      next[i][field] = val;
      return next;
    });
  }
  function addRow(){ setRows(function(prev){ return prev.concat([{strike:"",callOI:"",putOI:""}]); }); }

  var valid = rows.filter(function(r){ return r.strike && r.callOI && r.putOI; }).map(function(r){
    return { strike:parseFloat(r.strike), callOI:parseFloat(r.callOI), putOI:parseFloat(r.putOI) };
  });
  var callWall = valid.length ? valid.reduce(function(a,b){ return b.callOI>a.callOI?b:a; }) : null;
  var putWall = valid.length ? valid.reduce(function(a,b){ return b.putOI>a.putOI?b:a; }) : null;

  return (
    <div>
      <div style={{fontSize:12,color:T3,marginBottom:16,lineHeight:1.5}}>{t("opt.build_hint")}</div>
      {rows.map(function(r,i){
        return (
          <div key={i} style={{display:"flex",gap:8,marginBottom:8}}>
            <input placeholder={t("opt.ph.strike")} style={Object.assign({},inputStyle(),{marginBottom:4})} type="number" value={r.strike} onChange={function(e){updateRow(i,"strike",e.target.value);}}/>
            <input placeholder="Call OI" style={Object.assign({},inputStyle(),{marginBottom:4})} type="number" value={r.callOI} onChange={function(e){updateRow(i,"callOI",e.target.value);}}/>
            <input placeholder="Put OI" style={Object.assign({},inputStyle(),{marginBottom:4})} type="number" value={r.putOI} onChange={function(e){updateRow(i,"putOI",e.target.value);}}/>
          </div>
        );
      })}
      <button onClick={addRow} style={{background:"transparent",border:"1px solid "+BD,borderRadius:9,padding:"8px 12px",color:T2,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit",marginBottom:16,minHeight:44}}>+ Add Strike Row</button>

      {valid.length>0 ? (
        <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16}}>
          <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>{t("opt.read_title")}</div>
          <Row label={t("opt.res_side")} value={t("opt.strike_n",{n:callWall.strike})}/>
          <Row label={t("opt.sup_side")} value={t("opt.strike_n",{n:putWall.strike})} last={true}/>
        </div>
      ) : null}
    </div>
  );
}

function StrategyCards(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  T1=theme.c.text1;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, CARD = theme.c.card;

  return (
    <div>
      {STRATEGY_CARDS.map(function(s){
        return (
          <div key={s.name} style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16,marginBottom:12}}>
            <div style={{fontSize:14,fontWeight:800,color:T1,marginBottom:8}}>{s.name}</div>
            <Field label="Setup" text={s.setup}/>
            <Field label="Risk" text={s.risk}/>
            <Field label="Reward" text={s.reward}/>
            <Field label="Best Market Condition" text={s.bestCondition}/>
            <Field label="Common Mistakes" text={s.mistakes}/>
          </div>
        );
      })}
    </div>
  );
}

function MiniQuiz(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  T1=theme.c.text1;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, BLUE = theme.c.blue, CARD = theme.c.card, T2 = theme.c.text2, T3 = theme.c.text3;

  var progress = props.progress;
  var [idx,setIdx]=useState(0);
  var [answers,setAnswers]=useState({});
  var [submitted,setSubmitted]=useState(false);
  var q = QUIZ_QUESTIONS[idx];

  function pick(oi){
    if(submitted) return;
    setAnswers(function(prev){ var next=Object.assign({},prev); next[idx]=oi; return next; });
  }
  function next(){
    if(idx+1<QUIZ_QUESTIONS.length) setIdx(idx+1);
    else {
      setSubmitted(true);
      progress.markComplete("oip_quiz");
    }
  }

  if(submitted){
    var score = QUIZ_QUESTIONS.filter(function(qq,i){ return answers[i]==qq.correct; }).length;
    return (
      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16,textAlign:"center"}}>
        <div style={{fontSize:14,fontWeight:800,color:BLUE,marginBottom:8}}>{t("opt.quiz_done")}</div>
        <div style={{fontSize:12,color:T2}}>{t("opt.quiz_score",{s:score,n:QUIZ_QUESTIONS.length})}</div>
      </div>
    );
  }

  return (
    <div>
      <div style={{fontSize:12,color:T3,marginBottom:12}}>{t("opt.quiz_q",{i:idx+1,n:QUIZ_QUESTIONS.length})}</div>
      <div style={{fontSize:14,fontWeight:700,color:T1,marginBottom:16}}>{q.q}</div>
      {q.options.map(function(opt,oi){
        var picked = answers[idx]==oi;
        return (
          <div key={oi} onClick={function(){pick(oi);}} style={{border:"1px solid "+(picked?BLUE:BD),background:picked?"rgba(59,130,246,0.1)":"transparent",borderRadius:9,padding:"12px 12px",marginBottom:8,fontSize:12,color:T1,cursor:"pointer"}}>{opt}</div>
        );
      })}
      <button onClick={next} disabled={answers[idx]==null} style={{width:"100%",background:answers[idx]!=null?BLUE:CARD,border:"none",borderRadius:10,padding:12,color:answers[idx]!=null?"#fff":T3,fontSize:12,fontWeight:800,cursor:answers[idx]!=null?"pointer":"default",fontFamily:"inherit",marginTop:8,minHeight:44}}>{idx+1<QUIZ_QUESTIONS.length?t("opt.next"):t("opt.finish")}</button>
    </div>
  );
}
