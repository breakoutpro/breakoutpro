import { useState, useEffect } from "react";
import { useResponsive } from "../hooks/useResponsive";
import { useTheme } from "../theme/ThemeProvider";
import { track } from "../state/analyticsRegistry";
import {
  getSessionMeta, buildIndexRow, buildEvolution, buildVoiceSummary,
  buildUnverifiedSection, rankSectors, formatIstTime
} from "./MarketMoodData";
import {
  SectionHead, SectionHeadWithPill, UnavailableCard, IndexRow, GridWrap,
  EvolutionCard, Sparkline, buildMT
} from "./MarketMoodParts";
import DetailedAnalysis from "./DetailedAnalysis";
import NextMoveCard from "./NextMoveCard";
import { useNextMove } from "../hooks/useNextMove";
import { useLang, t as tr } from "../i18n/translations";
import { directionSpeech } from "./DirectionEngine";
import { useScannerData } from "./home/hooks/useScannerData";
import { useGiftNifty } from "../hooks/useGiftNifty";
import { speak as engineSpeak } from "../alerts/voiceEngine.js";
import { dataWord } from "../utils/dataWords";
import { useFiiDii } from "../state/fiiDiiFeed";
import { homeMood, rangeMoodText } from "./home/homeRangeMoodModel";
import { dailyTrend, verdictLine, moodReasonsRanked, reasonsView, newsImpact, nextLevels } from "./moodPageModel";
import { VerdictCard, ReasonsCard, NewsImpactCard, LevelsCard, SectorsBreadthCard } from "./MoodPageCards";

// BreakoutPro - MarketMood.jsx
// AI Market Mood - full open page. Owns page COMPOSITION only.
// All numbers come from the real useMarketMood() state (mm prop, same
// object MarketMoodCard.jsx already uses) via MarketMoodEngine.js
// (deterministic score) and api/market-mood-ai.js (grounded AI text).
// No static/fake datasets. Missing data renders honest UNAVAILABLE.
// Rules: no backtick, no triple-equals, ASCII only.

function speakText(t){
  try{
    engineSpeak(t);
  }catch(e){}
}

export default function MarketMood(props){
  var lang = useLang(); // re-render on language change (existing i18n system)
  var fd = useFiiDii();
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var MT = buildMT(theme);
  var mm = props.mm || {};
  // Live only: every value below comes from the real useMarketMood() state.
  // With no score yet the mood-dependent sections say so; nothing is filled in.
  var mood = mm.mood || null;
  var noMood = !mood || mood.score==null;
  var ai = mm.ai || null;
  var data = mm.data || null;
  var session = mm.session || "";
  var status = mm.status || "loading";
  // Breadth: the shared scanner store (advancing / declining over the scanned
  // NIFTY 50 stocks - not whole-exchange breadth, labelled as such).
  var scan = useScannerData();
  var breadth = scan && scan.breadth && scan.breadth.total > 0 ? scan.breadth : null;
  var gift = useGiftNifty();

  var responsive = useResponsive();
  var cols = responsive.columns || 1;
  // The shared shellConfig() caps desktop-class content at 900-1100px
  // regardless of actual screen width - correct for some pages, but too
  // narrow for this one's premium terminal feel. Widened locally, without
  // touching the shared registry other pages rely on.
  var wideLayout = responsive.isDesktop || responsive.isTV;
  var gapV = wideLayout ? 4 : 8;
  var padV = wideLayout ? "4px 6px" : 10;

  var sMeta = getSessionMeta(session, theme.c);
  var evolution = buildEvolution(data || {});

  var idx = (data && data.indices) || {};
  var niftyRow = buildIndexRow("NIFTY 50", idx.NIFTY, theme.c);
  var sensexRow = buildIndexRow("SENSEX", idx.SENSEX, theme.c);
  var bankRow = buildIndexRow("BANK NIFTY", idx.BANKNIFTY, theme.c);
  var vixRow = buildIndexRow("INDIA VIX", idx.VIX, theme.c);

  // Sector Rotation / Global Markets: real, server-populated groups.
  var sectorSection = buildUnverifiedSection(data && data.sectors);
  var rankedSectors = sectorSection.available ? rankSectors(sectorSection.items) : [];
  var globalSection = buildUnverifiedSection(data && data.global);

  var [speaking, setSpeaking] = useState(false);

  // Early Market Direction and Next Move Intelligence: ONE shared path (the
  // same hook the Home cards use) from the payload this page already holds.
  // No extra request; freshness is re-checked against the clock every 15 s.
  var nm = useNextMove(mm);
  var direction = nm.direction;
  var nextMove = nm.nextMove;
  var srcTs = nm.srcTs;
  var isLiveNow = !!(nextMove && nextMove.price && nextMove.price.kind=="live");
  var vixQ = data && data.indices ? data.indices.VIX : null;

  // Dec 30 (his ask): the five cards at the top, from data the page already has.
  var moodTx = rangeMoodText(lang);
  var fiiLive = fd && fd.state == "live" && fd.data && fd.data.fii && typeof fd.data.fii.net == "number"
    ? { net:fd.data.fii.net, date:fd.data.date ? String(fd.data.date).replace(/-\d{4}$/, "").replace("-", " ") : null } : null;
  var moodCard = noMood ? null : homeMood(mood, data, fiiLive ? { fii:{ net:fiiLive.net } } : null);
  var niftyTech = direction && direction.tech ? direction.tech.nifty : null;
  var trend = dailyTrend(niftyTech);
  var vLine = moodCard ? verdictLine(moodCard.score, trend, niftyTech) : null;
  var globalItems = data && data.global && data.global.items ? data.global.items : [];
  var reasons = moodReasonsRanked({ indices:idx, breadth:breadth, fii:fiiLive, sectors:sectorSection.available ? sectorSection.items : null,
    global:globalItems, usdinr:data && data.macro ? data.macro.usdinr : null });
  var niftyChg = idx.NIFTY && typeof idx.NIFTY.chgPct == "number" ? idx.NIFTY.chgPct : null;
  // News: the same market feed Home shows (/api/news?scope=india, cached on the server). Read
  // here with one plain request: importing the news store into this page's code bundle makes
  // the bundles load in a loop and the app go blank.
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
  // Dec 30 (his fix): one status line - how old the data is ("Updated 2 min ago"), from the
  // NIFTY quote's own time; "Market closed" goes in front only when the session is closed.
  var upTs = srcTs || mm.lastUpdated || null;
  var upMin = typeof upTs == "number" ? Math.max(0, Math.floor((Date.now() - upTs) / 60000)) : null;
  var closedNow = session == "CLOSED" || session == "WEEKEND" || session == "POST_CLOSE" || session == "PRE_OPEN";
  var updatedText = (closedNow ? "Closed \u2022 " : "") + (upMin == null ? "Updating..." : (upMin < 1 ? "Updated just now" : (upMin < 60 ? "Updated " + upMin + " min ago" : (upMin < 720 ? "Updated " + Math.floor(upMin / 60) + " hr ago" : "Updated " + String(formatIstTime(upTs)).split(",")[0]))));
  var levels = nextLevels(nextMove && nextMove.price ? nextMove.price.ltp : (idx.NIFTY ? idx.NIFTY.ltp : null), niftyTech);

  // Fires exactly once per genuine open (component mount), not on
  // re-render - matches the ANALYTICS_EVENTS allow-list in
  // analyticsRegistry.js ("feature_open": ["feature"]), no new event type.
  useEffect(function(){
    track("feature_open", { feature:"marketMood" });
  }, []);

  function onVoice(){
    var t = buildVoiceSummary(mood, ai, session);
    if(direction){ t = t + " " + dataWord(directionSpeech(direction)).replace(" bias developing", " readings building").replace(" risk rising", " readings building").replace("Signals are", "Readings are").replace("It is not a prediction or a trading instruction.", "Data only. The decision is yours."); }
    setSpeaking(true);
    speakText(t);
    setTimeout(function(){ setSpeaking(false); }, 1000);
  }

  var showOffline = status=="offline";

  return (
    <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:MT.BG,zIndex:350,overflowY:"auto"}}>

      {/* HEADER - single compact line, no hero area */}
      <div style={{background:MT.CARD,borderBottom:"1px solid "+MT.BD,position:"sticky",top:0,zIndex:5}}>
        <div style={{display:"flex",alignItems:"center",gap:10,padding:wideLayout?"6px 20px":"6px 12px",boxSizing:"border-box"}}>
          <button onClick={props.onClose} style={{background:theme.c.blueSoft,border:"none",borderRadius:8,width:30,height:30,color:MT.T1,fontSize:14,cursor:"pointer",flexShrink:0}}>&#8592;</button>
          <div data-testid="mood-page-title" style={{fontSize:wideLayout?17:15,fontWeight:800,color:MT.T1,whiteSpace:"nowrap"}}>Market Mood</div>
          <button onClick={onVoice} style={{background:"transparent",border:"1px solid "+MT.BLUE,borderRadius:7,padding:"4px 10px",color:MT.BLUE,fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"inherit",display:"inline-flex",alignItems:"center",gap:5}}>
            <span style={{fontSize:12}} dangerouslySetInnerHTML={{__html:"&#128266;"}}/>
            {speaking ? "Playing..." : "Listen"}
          </button>
          <div style={{fontSize:11,color:MT.T2,display:"flex",alignItems:"center",gap:4,marginLeft:"auto"}}>
            <span style={{width:6,height:6,borderRadius:"50%",background:sMeta.dot,display:"inline-block",flexShrink:0}}></span>
            <span data-testid="mood-updated" style={{whiteSpace:"nowrap"}}>{updatedText}</span>
          </div>
        </div>
      </div>

      <div data-testid="mood-page-body" style={{padding:wideLayout?"8px 20px 6px":"10px 12px 16px",width:"100%",boxSizing:"border-box"}}>

        {/* Dec 30 (his ask): his order, the same on phone and laptop - 1 Verdict, 2 Why it is
            moving, 3 News impact, 4 Next levels, 5 Sectors + Breadth. Laptop: 1-2 left, 3-5 right.
            The cards draw at once from whatever has arrived (no full-page skeleton), so the top
            two show first. Next Move details, the long analysis and the AI notes sit in one
            closed section under them. Snapshot, previous session, risk level, AI bias and the
            3-day box are gone: their facts are already in the cards above. */}
        {showOffline && !mood ? <div style={{padding:"6px 0 10px",color:MT.T2,fontSize:13}}>You are offline. Showing last-known data where available.</div> : null}
        <div data-testid="mood-top" style={{display:wideLayout ? "grid" : "flex",flexDirection:"column",gridTemplateColumns:wideLayout ? "minmax(0, 1fr) minmax(0, 1fr)" : undefined,gap:wideLayout ? 10 : 10,alignItems:"start"}}>
          <div data-testid="mood-col-left" style={{display:"flex",flexDirection:"column",gap:wideLayout ? 10 : 10,minWidth:0}}>
            <VerdictCard MT={MT} c={theme.c} wide={wideLayout} tx={moodTx} mood={moodCard} trend={trend} line={vLine}/>
            <ReasonsCard MT={MT} c={theme.c} wide={wideLayout} view={reasonsView(reasons, niftyChg)} title={niftyChg != null && niftyChg < 0 ? "Why is the market falling?" : (niftyChg != null && niftyChg > 0 ? "Why is the market rising?" : "Why is the market moving?")}/>
          </div>
          <div data-testid="mood-col-right" style={{display:"flex",flexDirection:"column",gap:wideLayout ? 10 : 10,minWidth:0}}>
            <NewsImpactCard MT={MT} c={theme.c} wide={wideLayout} list={newsList}/>
            <LevelsCard MT={MT} c={theme.c} wide={wideLayout} levels={levels}/>
            <SectorsBreadthCard MT={MT} c={theme.c} wide={wideLayout} breadth={breadth} sectors={sectorSection.available ? sectorSection.items : null}/>
          </div>
        </div>

        <details data-testid="mood-more" style={{marginTop:10,background:MT.CARD,border:"1px solid " + MT.BD,borderRadius:12,padding:wideLayout ? "7px 16px" : "10px 13px"}}>
          <summary style={{cursor:"pointer",fontSize:15,fontWeight:900,color:MT.T1}}>Next Move full details</summary>
          <div style={{marginTop:10}}>
            <div data-testid="next-move-section"><NextMoveCard nextMove={nextMove} wideLayout={wideLayout} gapV={gapV} padV={padV}/></div>
            <DetailedAnalysis nextMove={nextMove} mood={noMood ? null : mood} evolution={evolution} vixQuote={vixQ} usingDemo={noMood} wideLayout={wideLayout} gapV={gapV} padV={padV}/>
            {(function(){
              var cards = [];
              if(ai && ai.now) cards.push({ id:"why", title:tr("home.why"), body:ai.now });
              if(ai && ai.watchNext) cards.push({ id:"watch", title:tr("home.watch_q"), body:ai.watchNext });
              if(ai && ai.whatChanged) cards.push({ id:"changed", title:tr("home.changed_q", "WHAT CHANGED?"), body:ai.whatChanged });
              if(ai && ai.riskNote) cards.push({ id:"risk", title:"RISK NOTE", body:ai.riskNote });
              if(!cards.length) return null;
              return cards.map(function(x){
                return (
                  <div key={x.id} style={{marginTop:8}}>
                    <SectionHead>{x.title}</SectionHead>
                    <div style={{fontSize:13,color:MT.T1,lineHeight:1.45,overflowWrap:"anywhere"}}>{x.body}</div>
                  </div>
                );
              });
            })()}
          </div>
        </details>

        <div data-testid="mood-footer" style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:8,fontSize:11.5,color:MT.T3,marginTop:4}}>
          <span>Educational market data only. Not investment advice.</span>
        </div>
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
