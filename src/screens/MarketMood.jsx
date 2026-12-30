import { useState, useEffect, useRef } from "react";
import { useResponsive } from "../hooks/useResponsive";
import { useTheme } from "../theme/ThemeProvider";
import { track } from "../state/analyticsRegistry";
import { buildUnverifiedSection } from "./MarketMoodData";
import { buildMT } from "./MarketMoodParts";
import { useNextMove } from "../hooks/useNextMove";
import { useLang } from "../i18n/translations";
import { useScannerData } from "./home/hooks/useScannerData";
import { speak as engineSpeak } from "../alerts/voiceEngine.js";
import { useFiiDii } from "../state/fiiDiiFeed";
import { useFastIndexQuotes, withFastPrices } from "../hooks/useFastIndexQuotes";
import { getMarketStatus } from "../utils/marketStatus";
import { homeMood } from "./home/homeRangeMoodModel";
import { dailyTrend, verdictKeys, moodReasonsRanked, reasonsView, newsImpact, nextLevels } from "./moodPageModel";
import { MoodStrip, VerdictCard, ReasonsCard, NewsImpactCard, LevelsSectorsCard } from "./MoodPageCards";
import { listenScript } from "./moodListen.js";
import { mtx } from "./moodI18n.js";
import LangPicker from "../components/LangPicker";

// BreakoutPro - MarketMood.jsx
// AI Market Mood - full open page. Owns page COMPOSITION only.
// Dec 30 (his ask, final): a top strip (NIFTY, BANKNIFTY, VIX, seconds since the price) and four
// cards only, the same on phone and laptop: 1 Verdict, 2 Why falling / rising, 3 News impact,
// 4 Key Levels Today + Sectors / Breadth. Next Move details, the long analysis, Supporting /
// Against, Key Indicators, Market Context, Recent Structure and Data Quality are no longer on this
// page (their code and data are unchanged; other screens still use them). Listen speaks a short
// script in the app's language with Pause and Stop. All numbers are the real useMarketMood()
// state; with no data a card says it is loading, nothing is filled in.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
function stopVoice(){ try{ if(window.speechSynthesis) window.speechSynthesis.cancel(); }catch(e){} }

export default function MarketMood(props){
  var L = useLang();
  var fd = useFiiDii();
  var theme = useTheme();
  var MT = buildMT(theme);
  var mm = props.mm || {};
  var mood = mm.mood || null;
  var noMood = !mood || mood.score==null;
  var fast = useFastIndexQuotes();
  var data = withFastPrices(mm.data || null, fast);
  var session = mm.session || "";
  var status = mm.status || "loading";
  // Breadth: the shared scanner store (advancing / declining over the 50 large caps it scans).
  var scan = useScannerData();
  var breadth = scan && scan.breadth && scan.breadth.total > 0 ? scan.breadth : null;

  var responsive = useResponsive();
  var wideLayout = responsive.isDesktop || responsive.isTV;
  var idx = (data && data.indices) || {};
  var sectorSection = buildUnverifiedSection(data && data.sectors);

  var nm = useNextMove(mm);
  var direction = nm.direction;
  var nextMove = nm.nextMove;

  var fiiLive = fd && fd.state == "live" && fd.data && fd.data.fii && typeof fd.data.fii.net == "number"
    ? { net:fd.data.fii.net, date:fd.data.date ? String(fd.data.date).replace(/-\d{4}$/, "").replace("-", " ") : null } : null;
  var moodCard = noMood ? null : homeMood(mood, data, fiiLive ? { fii:{ net:fiiLive.net } } : null);
  var niftyTech = direction && direction.tech ? direction.tech.nifty : null;
  var trend = dailyTrend(niftyTech);
  var vKeys = moodCard ? verdictKeys(moodCard.score, trend, niftyTech) : null;
  var globalItems = data && data.global && data.global.items ? data.global.items : [];
  var reasons = moodReasonsRanked({ indices:idx, breadth:breadth, fii:fiiLive, sectors:sectorSection.available ? sectorSection.items : null,
    global:globalItems, usdinr:data && data.macro ? data.macro.usdinr : null });
  var niftyChg = idx.NIFTY && isNum(idx.NIFTY.chgPct) ? idx.NIFTY.chgPct : null;
  var view = reasonsView(reasons, niftyChg);
  // News: the same market feed Home shows (/api/news?scope=india, cached on the server), read with
  // one plain request: importing the news store into this page's bundle makes the bundles load in
  // a loop and the app go blank.
  var [newsItems, setNewsItems] = useState([]);
  useEffect(function(){
    var alive = true;
    try{
      fetch("/api/news?scope=india").then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
        if(alive && j && j.ok && Array.isArray(j.items)) setNewsItems(j.items.map(newsRow));
      }).catch(function(){});
    }catch(e){}
    return function(){ alive = false; };
  }, []);
  var crudeQ = globalItems.filter(function(g){ return g && g.name == "Crude Oil (WTI)"; })[0];
  var dxyQ = globalItems.filter(function(g){ return g && g.name == "Dollar Index"; })[0];
  var fxQ = data && data.macro ? data.macro.usdinr : null;
  var newsList = newsImpact(newsItems, 3, { fiiNet:fiiLive ? fiiLive.net : null, crudeChg:crudeQ ? crudeQ.chgPct : null,
    dxyChg:dxyQ ? dxyQ.chgPct : null, usdinrChg:fxQ ? fxQ.chgPct : null });
  var levels = nextLevels(idx.NIFTY && isNum(idx.NIFTY.ltp) ? idx.NIFTY.ltp : (nextMove && nextMove.price ? nextMove.price.ltp : null), niftyTech);

  // Strip time: the NIFTY quote's own time - the 3 s fast price when it is fresh, else the market
  // store's source time. Never the time we fetched it.
  var fN = fast && fast.NIFTY;
  var fastTs = fN && isNum(fN.asOf) && isNum(fN.at) && Date.now() - fN.at <= 30000 ? fN.asOf : null;
  var storeTs = idx.NIFTY && idx.NIFTY.freshness && isNum(idx.NIFTY.freshness.sourceTimestamp) ? idx.NIFTY.freshness.sourceTimestamp : null;
  var stripTs = fastTs != null && (storeTs == null || fastTs > storeTs) ? fastTs : (storeTs != null ? storeTs : (isNum(nm.srcTs) ? nm.srcTs : null));
  var ms = getMarketStatus();
  var marketOpen = !!(ms && (ms.status == "open" || ms.status == "muhurat"));

  useEffect(function(){ track("feature_open", { feature:"marketMood" }); }, []);

  // Listen: built fresh from the numbers on screen at each press, spoken one sentence at a time so
  // Pause can stop between sentences on every phone and Resume carries on from that sentence.
  var [play, setPlay] = useState("idle");
  var player = useRef({ list:[], i:0, run:0, lang:"en" });
  useEffect(function(){ return function(){ player.current.run++; stopVoice(); }; }, []);
  function sayFrom(i){
    var st = player.current, run = st.run;
    if(i >= st.list.length){ setPlay("idle"); st.i = 0; return; }
    st.i = i;
    var r = engineSpeak(st.list[i], st.lang, { onend:function(){ if(player.current.run == run) sayFrom(i + 1); } });
    if(!r || !r.ok) setPlay("idle");
  }
  function onListen(){
    var st = player.current;
    st.run++;
    st.lang = L;
    st.list = listenScript({ lang:L, mood:moodCard, niftyChg:niftyChg, rows:reasons, levels:levels,
      sectors:sectorSection.available ? sectorSection.items : null, bankChg:idx.BANKNIFTY ? idx.BANKNIFTY.chgPct : null });
    if(!st.list.length) return;
    setPlay("playing");
    sayFrom(0);
  }
  function onPause(){ player.current.run++; stopVoice(); setPlay("paused"); }
  function onResume(){ player.current.run++; setPlay("playing"); sayFrom(player.current.i); }
  function onStop(){ player.current.run++; player.current.i = 0; stopVoice(); setPlay("idle"); }
  var pill = function(id, label, onClick, solid){
    return (
      <button type="button" data-testid={id} onClick={onClick}
        style={{background:solid ? MT.BLUE : "transparent",border:"1px solid " + MT.BLUE,borderRadius:7,padding:"4px 9px",color:solid ? "#fff" : MT.BLUE,fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",flexShrink:0}}>{label}</button>
    );
  };

  var titleKey = niftyChg != null && niftyChg < 0 ? "why_down" : (niftyChg != null && niftyChg > 0 ? "why_up" : "why_flat");
  var showOffline = status=="offline";

  return (
    <div data-testid="mood-page" style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:MT.BG,zIndex:350,overflowY:"auto",overflowX:"hidden"}}>
      <div style={{background:MT.CARD,borderBottom:"1px solid "+MT.BD,position:"sticky",top:0,zIndex:5}}>
        <div style={{display:"flex",alignItems:"center",gap:8,padding:wideLayout?"5px 20px":"6px 12px",boxSizing:"border-box"}}>
          <button onClick={props.onClose} aria-label="Back" style={{background:theme.c.blueSoft,border:"none",borderRadius:8,width:30,height:30,color:MT.T1,fontSize:14,cursor:"pointer",flexShrink:0}}>&#8592;</button>
          <div data-testid="mood-page-title" style={{fontSize:wideLayout?17:15,fontWeight:800,color:MT.T1,whiteSpace:"nowrap"}}>Market Mood</div>
          <div data-testid="mood-listen" data-state={play} style={{display:"flex",gap:5,minWidth:0}}>
            {play == "idle" ? pill("mood-listen-play", "\u25b6 " + mtx(L, "listen"), onListen, false) : null}
            {play == "playing" ? pill("mood-listen-pause", "\u275a\u275a " + mtx(L, "pause"), onPause, true) : null}
            {play == "paused" ? pill("mood-listen-resume", "\u25b6 " + mtx(L, "resume"), onResume, true) : null}
            {play != "idle" ? pill("mood-listen-stop", "\u25a0 " + mtx(L, "stop"), onStop, false) : null}
          </div>
          <div style={{marginLeft:"auto",display:"flex"}}><LangPicker color={MT.T1} border={MT.BD}/></div>
        </div>
      </div>

      <div data-testid="mood-page-body" style={{padding:wideLayout?"7px 20px 6px":"8px 10px 14px",width:"100%",boxSizing:"border-box",display:"flex",flexDirection:"column",gap:8}}>
        <MoodStrip MT={MT} c={theme.c} wide={wideLayout} L={L} idx={idx} ts={stripTs} open={marketOpen}/>
        {showOffline && !mood ? <div style={{color:MT.T2,fontSize:13}}>You are offline. Showing last-known data where available.</div> : null}
        <div data-testid="mood-top" style={{display:wideLayout ? "grid" : "flex",flexDirection:"column",gridTemplateColumns:wideLayout ? "minmax(0, 1fr) minmax(0, 1fr)" : undefined,gap:8,alignItems:wideLayout ? "start" : "stretch",width:"100%",minWidth:0}}>
          <div data-testid="mood-col-left" style={{display:"flex",flexDirection:"column",gap:8,minWidth:0,width:"100%"}}>
            <VerdictCard MT={MT} c={theme.c} wide={wideLayout} L={L} mood={moodCard} trend={trend} v={vKeys}/>
            <ReasonsCard MT={MT} c={theme.c} wide={wideLayout} L={L} view={view} titleKey={titleKey}/>
          </div>
          <div data-testid="mood-col-right" style={{display:"flex",flexDirection:"column",gap:8,minWidth:0,width:"100%"}}>
            <NewsImpactCard MT={MT} c={theme.c} wide={wideLayout} L={L} list={newsList}/>
            <LevelsSectorsCard MT={MT} c={theme.c} wide={wideLayout} L={L} levels={levels} breadth={breadth} sectors={sectorSection.available ? sectorSection.items : null}/>
          </div>
        </div>
        <div data-testid="mood-footer" style={{fontSize:11,color:MT.T3}}>{mtx(L, "disc")}</div>
      </div>
    </div>
  );
}

// One news item as the News impact card reads it: title, link, paper, summary and "12m ago".
function newsRow(it){
  var ms = it && it.pubDate ? Date.parse(it.pubDate) : NaN, time = "";
  if(isFinite(ms)){
    var m = Math.floor((Date.now() - ms) / 60000);
    time = m < 1 ? "Just now" : (m < 60 ? m + "m ago" : (m < 1440 ? Math.floor(m / 60) + "h ago" : Math.floor(m / 1440) + "d ago"));
  }
  return { title:it && it.title ? String(it.title) : "", link:it && it.link ? String(it.link) : "", source:it && it.source ? String(it.source) : "", summary:it && it.summary ? String(it.summary) : "", time:time };
}
