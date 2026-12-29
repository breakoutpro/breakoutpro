import { useState, useEffect } from "react";
import { useResponsive } from "../hooks/useResponsive";
import { useTheme } from "../theme/ThemeProvider";
import { track } from "../state/analyticsRegistry";
import { SkeletonCard, SkeletonList } from "../components/Skeleton";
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
import { moodFactors, moodChangeLine } from "./moodPageModel";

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

  var showLoading = status=="loading" && !mood;
  var showOffline = status=="offline";

  return (
    <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:MT.BG,zIndex:350,overflowY:"auto"}}>

      {/* HEADER - single compact line, no hero area */}
      <div style={{background:MT.CARD,borderBottom:"1px solid "+MT.BD,position:"sticky",top:0,zIndex:5}}>
        <div style={{display:"flex",alignItems:"center",gap:10,padding:wideLayout?"6px 20px":"6px 12px",boxSizing:"border-box"}}>
          <button onClick={props.onClose} style={{background:theme.c.blueSoft,border:"none",borderRadius:8,width:30,height:30,color:MT.T1,fontSize:14,cursor:"pointer",flexShrink:0}}>&#8592;</button>
          <div data-testid="mood-page-title" style={{fontSize:wideLayout?17:15,fontWeight:800,color:MT.T1}}>Market Mood</div>
          <button onClick={onVoice} style={{background:"transparent",border:"1px solid "+MT.BLUE,borderRadius:7,padding:"4px 10px",color:MT.BLUE,fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"inherit",display:"inline-flex",alignItems:"center",gap:5}}>
            <span style={{fontSize:12}} dangerouslySetInnerHTML={{__html:"&#128266;"}}/>
            {speaking ? "Playing..." : "Listen"}
          </button>
          <div style={{fontSize:11,color:MT.T2,display:"flex",alignItems:"center",gap:4,marginLeft:"auto"}}>
            <span style={{width:6,height:6,borderRadius:"50%",background:sMeta.dot,display:"inline-block",flexShrink:0}}></span>
            <span>{tr("nm.sess." + session, sMeta.label)}</span>
          </div>
        </div>
      </div>

      <div data-testid="mood-page-body" style={{padding:wideLayout?"12px 20px 20px":"10px 12px 16px",width:"100%",boxSizing:"border-box"}}>

        {showLoading ? (
          <div>
            <SkeletonCard height={140}/>
            <SkeletonList count={3} height={60}/>
          </div>
        ) : showOffline && !mood ? (
          <div style={{padding:"32px 0",textAlign:"center",color:MT.T2,fontSize:12}}>You are offline. Showing last-known data where available.</div>
        ) : (
          <>
        {/* NEXT MOVE INTELLIGENCE - the compact primary card. Everything else
            (evidence, EMA values, market mood, timeline, data quality) sits in
            ONE collapsed "Detailed Analysis" section directly below it. */}
        {/* Dec 29 (his ask): the page opens on the mood itself - score, one line per reason, what
            would change it. Next Move Intelligence is its own section below. */}
        <MoodSummary MT={MT} c={theme.c} wide={wideLayout} mood={noMood ? null : mood} data={data} lang={lang}
          fii={fd && fd.state == "live" && fd.data && fd.data.fii ? { net:fd.data.fii.net, date:fd.data.date ? String(fd.data.date).replace(/-\d{4}$/, "").replace("-", " ") : null } : null}
          breadth={breadth} sectors={sectorSection.available ? sectorSection.items : null}/>
        <div data-testid="mood-page-more" style={wideLayout ? { zoom:1.2 } : null}>
        <div data-testid="next-move-section"><NextMoveCard nextMove={nextMove} wideLayout={wideLayout} gapV={gapV} padV={padV}/></div>
        <DetailedAnalysis nextMove={nextMove} mood={noMood ? null : mood} evolution={evolution} vixQuote={vixQ} usingDemo={noMood} wideLayout={wideLayout} gapV={gapV} padV={padV}/>

        {/* MARKET INTELLIGENCE - grounded AI text. Shown only when real text
            exists; there are no placeholder cards. (The old "Market Mood
            Breakdown" bars were computed from the score, not measured, and are
            removed.) */}
        {(function(){
          var cards = [];
          if(ai && ai.now) cards.push({ id:"why", title:tr("home.why"), body:ai.now });
          if(ai && ai.watchNext) cards.push({ id:"watch", title:tr("home.watch_q"), body:ai.watchNext });
          if(ai && ai.whatChanged) cards.push({ id:"changed", title:tr("home.changed_q", "WHAT CHANGED?"), body:ai.whatChanged });
          var drivers = ai && ai.keyDrivers && ai.keyDrivers.length ? ai.keyDrivers : null;
          if(!cards.length && !drivers) return null;
          return (
            <div style={{display:wideLayout?"grid":"block",gridTemplateColumns:wideLayout?"repeat(auto-fit, minmax(220px, 1fr))":undefined,gap:gapV,marginBottom:gapV}}>
              {cards.map(function(c){
                return (
                  <div key={c.id} style={{marginBottom:wideLayout?0:6}}>
                    <SectionHead>{c.title}</SectionHead>
                    <div style={{background:MT.CARD2,border:"1px solid "+MT.BD,borderRadius:12,padding:padV,boxSizing:"border-box"}}>
                      <div style={{fontSize:11,color:MT.T1,lineHeight:1.35,overflowWrap:"anywhere"}}>{c.body}</div>
                    </div>
                  </div>
                );
              })}
              {drivers ? (
                <div>
                  <SectionHead>{tr("home.drivers_q", "KEY DRIVERS")}</SectionHead>
                  <div style={{background:MT.CARD2,border:"1px solid "+MT.BD,borderRadius:12,padding:padV,boxSizing:"border-box",display:"flex",flexWrap:"wrap",gap:6}}>
                    {drivers.map(function(d,i){
                      return <span key={i} style={{fontSize:12,color:MT.T2,background:MT.CARD,border:"1px solid "+MT.BD,borderRadius:6,padding:"4px 8px",overflowWrap:"anywhere"}}>{d}</span>;
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })()}

        {/* RISK NOTE - own section, real ai.riskNote only */}
        {ai && ai.riskNote ? (
          <div style={{marginBottom:gapV}}>
            <SectionHead>RISK NOTE</SectionHead>
            <div style={{background:MT.CARD2,border:"1px solid "+MT.WARN,borderRadius:12,padding:padV}}>
              <div style={{fontSize:12,color:MT.WARN,lineHeight:1.6}}>{ai.riskNote}</div>
            </div>
          </div>
        ) : null}

        {/* DATA STATUS - honest indicator of live vs unavailable, never fabricated */}
        <div style={{fontSize:11,color:MT.T3,marginBottom:gapV}}>
          {status!=="ok" ? tr("nm.status.unavail") : (isLiveNow ? tr("nm.status.live") : (srcTs ? tr("nm.status.last",{t:formatIstTime(srcTs)}) : tr("nm.status.unavail")))}
        </div>

        {/* MARKET SNAPSHOT - one compact card, 4-column grid inside, same real index data as below */}
        <div style={{background:MT.CARD,border:"1px solid "+MT.BD,borderRadius:8,padding:padV,marginBottom:gapV}}>
          <div style={{fontSize:10,fontWeight:800,color:MT.T1,marginBottom:4}}>MARKET SNAPSHOT</div>
          <div style={{display:wideLayout?"grid":"block",gridTemplateColumns:wideLayout?"repeat(auto-fit, minmax(160px, 1fr))":"repeat(2, minmax(0, 1fr))",gap:wideLayout?6:6}}>
            {[["NIFTY", niftyRow], ["BANKNIFTY", bankRow], ["SENSEX", sensexRow], ["GIFTNIFTY", null], ["VIX", vixRow]].map(function(pair,i){
              var key = pair[0], row = pair[1];
              if(key==="GIFTNIFTY"){
                var gUp = gift && gift.chgPct!=null ? gift.chgPct>=0 : null;
                return (
                  <div key={i} style={{background:MT.CARD2,border:"1px solid "+MT.BD,borderRadius:8,padding:"6px 7px",marginBottom:wideLayout?0:6,boxSizing:"border-box",minWidth:0}}>
                    <div style={{fontSize:10,fontWeight:700,color:MT.T2,marginBottom:2}}>GIFT NIFTY</div>
                    {gift && gift.ltp!=null ? (
                      <div>
                        <div style={{fontSize:13,fontWeight:800,color:MT.T1}}>{Number(gift.ltp).toLocaleString("en-IN",{maximumFractionDigits:2})}</div>
                        {gift.chgPct!=null ? <div style={{fontSize:10,fontWeight:700,color:gUp?MT.SENT_GREEN:MT.SENT_RED}}>{gUp?"\u25b2 ":"\u25bc "}({(gUp?"+":"")+Number(gift.chgPct).toFixed(2)}%)</div> : null}
                        {gift.asOf ? <div style={{fontSize:9,color:MT.T3,marginTop:1}}>{tr("nm.idx.asof",{t:formatIstTime(gift.asOf)})}</div> : null}
                      </div>
                    ) : <div style={{fontSize:11,color:MT.T2}}>Data unavailable</div>}
                  </div>
                );
              }
              return (
                <div key={i} style={{background:MT.CARD2,border:"1px solid "+MT.BD,borderRadius:8,padding:"6px 7px",marginBottom:wideLayout?0:6,boxSizing:"border-box",minWidth:0}}>
                  <div style={{fontSize:10,fontWeight:700,color:MT.T2,marginBottom:2}}>{row.name}</div>
                  {row.available ? (
                    <div>
                      <div style={{fontSize:13,fontWeight:800,color:MT.T1}}>{row.ltp}</div>
                      <div style={{fontSize:10,fontWeight:700,color:row.up==null?MT.T2:(row.up?MT.SENT_GREEN:MT.SENT_RED)}}>{row.up==null?"":(row.up?"\u25b2 ":"\u25bc ")}{row.absChange ? row.absChange+" " : ""}({row.chgPct})</div>
                      {row.dayLow && row.dayHigh ? <div style={{fontSize:9,color:MT.T3,marginTop:1}}>Low: {row.dayLow} &nbsp; High: {row.dayHigh}</div> : null}
                      <div style={{fontSize:9,color:MT.T3,marginTop:1}}>{row.sourceTs ? tr("nm.idx.asof",{t:formatIstTime(row.sourceTs)}) : tr("nm.src.na")}</div>
                      {data && data.indexHistory && data.indexHistory[key] && data.indexHistory[key].points && data.indexHistory[key].points.length>=2 ? (
                        <div style={{marginTop:4}}><Sparkline points={data.indexHistory[key].points} inverse={key==="VIX"} height={28}/></div>
                      ) : null}
                    </div>
                  ) : <div style={{fontSize:11,color:MT.T2}}>Data unavailable</div>}
                </div>
              );
            })}
          </div>
        </div>

        {/* SESSION / SECTOR ROTATION / MARKET BREADTH / GLOBAL MARKETS - single 4-column row on wide screens (was 3 separate blocks), matching the reference layout density */}
        <div style={{display:wideLayout?"grid":"block",gridTemplateColumns:wideLayout?"repeat(4, 1fr)":undefined,gap:gapV,marginBottom:gapV,alignItems:"start"}}>
          <div style={{marginBottom:wideLayout?0:8}}>
            <SectionHead>PREVIOUS / CURRENT SESSION</SectionHead>
            <div style={{background:MT.CARD,border:"1px solid "+MT.BD,borderRadius:14,overflow:"hidden"}}>
              <IndexRow row={niftyRow}/>
              <IndexRow row={sensexRow}/>
              <IndexRow row={bankRow}/>
            </div>
          </div>

          <div style={{marginBottom:wideLayout?0:8}}>
            {sectorSection.available ? (
              <div>
                <SectionHeadWithPill status={sectorSection.status}>SECTOR ROTATION</SectionHeadWithPill>
                <GridWrap columns={2}>
                  {rankedSectors.map(function(s,i){
                    var color = s.up==null?MT.T2:(s.up?MT.SENT_GREEN:MT.SENT_RED);
                    return (
                      <div key={i} style={{background:MT.CARD,border:"1px solid "+MT.BD,borderRadius:8,padding:7}}>
                        <div style={{fontSize:10,color:MT.T1,fontWeight:700}}>{s.name}</div>
                        <div style={{fontSize:10,color:color,marginTop:1}}>{s.chgPct!=null ? (s.chgPct>=0?"+":"")+s.chgPct+"%" : "--"}</div>
                      </div>
                    );
                  })}
                </GridWrap>
              </div>
            ) : (
              <div>
                <SectionHead>SECTOR ROTATION</SectionHead>
                <UnavailableCard title="Sector Rotation" hideTitle={true} note="No verified sector-index provider connected yet."/>
              </div>
            )}
          </div>

          <div style={{marginBottom:wideLayout?0:8}}>
            <SectionHead>MARKET BREADTH</SectionHead>
            {breadth ? (
              <div style={{background:MT.CARD,border:"1px solid "+MT.BD,borderRadius:8,padding:padV}}>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,textAlign:"center"}}>
                  <div><div style={{fontSize:10,color:MT.T3}}>Advances</div><div style={{fontSize:13,fontWeight:800,color:MT.SENT_GREEN}}>{breadth.adv}</div></div>
                  <div><div style={{fontSize:10,color:MT.T3}}>Declines</div><div style={{fontSize:13,fontWeight:800,color:MT.SENT_RED}}>{breadth.dec}</div></div>
                  <div><div style={{fontSize:10,color:MT.T3}}>Unchanged</div><div style={{fontSize:13,fontWeight:800,color:MT.T1}}>{breadth.unch}</div></div>
                </div>
                <div style={{fontSize:9,color:MT.T3,marginTop:4}}>Stocks scanned: {breadth.total}{scan.generatedAt ? " \u2022 " : ""}{scan.generatedAt ? formatIstTime(scan.generatedAt) : ""}</div>
              </div>
            ) : <UnavailableCard title="Market Breadth" hideTitle={true} note="Data unavailable"/>}
          </div>

          <div>
            {globalSection.available ? (
              <div>
                <SectionHeadWithPill status={globalSection.status}>GLOBAL MARKETS</SectionHeadWithPill>
                <GridWrap columns={2}>
                  {globalSection.items.map(function(g,i){
                    var color = g.up==null?MT.T2:(g.up?MT.SENT_GREEN:MT.SENT_RED);
                    return (
                      <div key={i} style={{background:MT.CARD,border:"1px solid "+MT.BD,borderRadius:8,padding:7}}>
                        <div style={{fontSize:10,color:MT.T1,fontWeight:700}}>{g.name}</div>
                        <div style={{fontSize:10,color:color,marginTop:1}}>{g.chgPct!=null ? (g.chgPct>=0?"+":"")+g.chgPct+"%" : "--"}</div>
                      </div>
                    );
                  })}
                </GridWrap>
              </div>
            ) : (
              <div>
                <SectionHead>GLOBAL MARKETS</SectionHead>
                <UnavailableCard title="Global Markets" hideTitle={true} note="No verified global-index provider connected yet."/>
              </div>
            )}
          </div>

        </div>

        {/* 3-DAY EVOLUTION / RISK LEVEL / AI TRADE BIAS / DISCLAIMER - single
            4-column row on wide screens (was two separate 2-column rows).
            Support/Resistance, Scenarios and Important Events remain removed
            per an earlier round's explicit instruction to reduce this page's
            information architecture; Sector Rotation, Market Breadth, Global
            Markets and the Session table are restored above per this
            round's explicit "do not delete" instruction. Their underlying
            data functions were never deleted from the project either way. */}
        <div style={{display:wideLayout?"grid":"block",gridTemplateColumns:wideLayout?"repeat(4, 1fr)":undefined,gap:gapV,marginBottom:gapV,alignItems:"start"}}>
          <div style={{marginBottom:wideLayout?0:8}}>
            <SectionHead>3-DAY EVOLUTION</SectionHead>
            <EvolutionCard evolution={evolution}/>
          </div>
          <div style={{marginBottom:wideLayout?0:8}}>
            <SectionHead>RISK LEVEL</SectionHead>
            <div style={{background:MT.CARD,border:"1px solid "+MT.BD,borderRadius:8,padding:padV}}>
              {vixRow && vixRow.available ? (function(){
                var vixNum = parseFloat(String(vixRow.ltp).replace(/,/g,""));
                var riskLabel = isNaN(vixNum) ? null : (vixNum<13?"Low":(vixNum<=18?"Moderate":"High"));
                var riskColor = riskLabel==="Low"?MT.BLUE:(riskLabel==="High"?MT.WARN:MT.SENT_YELLOW);
                return riskLabel ? (
                  <div>
                    <div style={{fontSize:13,fontWeight:800,color:riskColor,marginBottom:4}}>{riskLabel}</div>
                    <div style={{fontSize:11,color:MT.T3}}>VIX-based: &lt;13 Low, 13-18 Mod, &gt;18 High</div>
                  </div>
                ) : <div style={{fontSize:11,color:MT.T2}}>No verified VIX value available right now.</div>;
              })() : <div style={{fontSize:11,color:MT.T2}}>No verified VIX value available right now.</div>}
            </div>
          </div>
          <div style={{marginBottom:wideLayout?0:8}}>
            <SectionHead>AI TRADE BIAS</SectionHead>
            <div style={{background:MT.CARD,border:"1px solid "+MT.BD,borderRadius:8,padding:padV}}>
              {mood && mood.score!=null ? (
                <div style={{fontSize:13,fontWeight:800,color:mood.label.indexOf("Bullish")>=0?MT.SENT_GREEN:(mood.label.indexOf("Bearish")>=0?MT.SENT_RED:MT.SENT_YELLOW)}}>{mood.stage}</div>
              ) : <div style={{fontSize:11,color:MT.T2}}>No verified mood data available right now.</div>}
              <div style={{fontSize:12,color:MT.T3,marginTop:6}}>Educational market bias only. Not a trading instruction.</div>
            </div>
          </div>
          <div style={{background:MT.WARN+"14",border:"1px solid "+MT.WARN+"55",borderRadius:8,padding:padV}}>
            <div style={{fontSize:11,fontWeight:800,color:MT.WARN,marginBottom:6}}>Educational Market Observation Only. Not Investment Advice.</div>
            <div style={{fontSize:10,color:MT.T2,lineHeight:1.35}}>This analysis is for educational purposes only and should not be considered as investment advice.</div>
          </div>
        </div>

        {/* FOOTER DATA STATUS - compact, real status only */}
        <div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:8,fontSize:9,color:MT.T3,paddingTop:5,borderTop:"1px solid "+MT.BD}}>
          <span>Freshness is shown on each value &#8226; Sections without a verified source say Data unavailable</span>
          <span>Market Mood Score is deterministic and data-driven.</span>
        </div>
        </div>

          </>
        )}

      </div>
    </div>
  );
}

// Dec 29 (his ask): the top of the page - the score big with its word, then one short line per
// reason (VIX, Market Breadth, FII, Sectors, BANKNIFTY) in green or red, then one line on what
// would change the mood. Plain words, no paragraphs. Only real data: a reason with none is left out.
function MoodSummary(props){
  var MT = props.MT, c = props.c, wide = props.wide;
  var tx = rangeMoodText(props.lang);
  var m = props.mood ? homeMood(props.mood, props.data, props.fii ? { fii:{ net:props.fii.net } } : null) : null;
  var rows = moodFactors({ indices:props.data && props.data.indices, breadth:props.breadth, fii:props.fii, sectors:props.sectors });
  var change = m ? moodChangeLine(m.score, rows) : null;
  var toneCol = function(t){ return t == "up" ? c.up : (t == "down" ? c.down : MT.T2); };
  var col = m ? (m.tone == "down" ? c.down : (m.tone == "up" ? c.up : c.gold)) : MT.T2;
  return (
    <section data-testid="mood-summary" aria-label="Market Mood"
      style={{display:wide ? "grid" : "block",gridTemplateColumns:wide ? "minmax(260px, 1fr) minmax(0, 2.4fr)" : undefined,gap:wide ? 24 : 0,
        background:MT.CARD,border:"1px solid " + MT.BD,borderRadius:12,padding:wide ? "18px 22px" : "14px 14px",marginBottom:14,boxSizing:"border-box"}}>
      <div>
        <div style={{fontSize:wide ? 15 : 14,fontWeight:800,color:MT.T2}}>Market Mood score</div>
        {m ? (
          <div style={{display:"flex",alignItems:"baseline",gap:10,marginTop:4,flexWrap:"wrap"}}>
            <span data-testid="mood-score" style={{fontSize:wide ? 64 : 52,fontWeight:900,lineHeight:1,color:col,fontVariantNumeric:"tabular-nums",letterSpacing:-1}}>{m.score}<span style={{fontSize:wide ? 22 : 18,fontWeight:800,color:MT.T3}}>/100</span></span>
            <span data-testid="mood-word" style={{fontSize:wide ? 26 : 22,fontWeight:900,color:col}}>{tx[m.wordKey]}</span>
          </div>
        ) : <div style={{fontSize:15,fontWeight:700,color:MT.T2,marginTop:6}}>Score not available yet</div>}
        {m ? <div aria-hidden="true" style={{position:"relative",height:8,borderRadius:4,background:MT.BD,marginTop:12}}><div style={{position:"absolute",left:0,top:0,bottom:0,width:m.score + "%",borderRadius:4,background:col}}/></div> : null}
        {change ? <div data-testid="mood-change" style={{fontSize:wide ? 15 : 14,fontWeight:700,color:MT.T1,lineHeight:1.4,marginTop:12}}>{change}</div> : null}
      </div>
      <div style={{marginTop:wide ? 0 : 12}}>
        <div style={{fontSize:wide ? 15 : 14,fontWeight:800,color:MT.T2,marginBottom:4}}>Why</div>
        {rows.length ? rows.map(function(r){
          return (
            <div key={r.key} data-testid="mood-why-row" data-tone={r.tone}
              style={{display:"grid",gridTemplateColumns:wide ? "12px 150px 220px minmax(0,1fr)" : "12px 110px minmax(0,1fr)",alignItems:"baseline",gap:wide ? 12 : 8,padding:wide ? "9px 0" : "8px 0",borderTop:"1px solid " + MT.BD,fontSize:wide ? 16 : 14,fontVariantNumeric:"tabular-nums"}}>
              <span aria-hidden="true" style={{width:10,height:10,borderRadius:5,background:toneCol(r.tone),alignSelf:"center"}}/>
              <b style={{color:MT.T1}}>{r.name}</b>
              <span style={{color:toneCol(r.tone),fontWeight:800}}>{r.value}</span>
              <span style={{color:MT.T2,fontWeight:600,gridColumn:wide ? undefined : "2 / 4"}}>{r.note}</span>
            </div>
          );
        }) : <div style={{fontSize:14,color:MT.T2}}>No reason data yet.</div>}
      </div>
    </section>
  );
}
