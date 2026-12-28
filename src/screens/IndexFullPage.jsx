import { INDEX_ABOUT, normIndexKey, floorPivots, returnOver, RETURN_PERIODS, rangeOver, istDay } from "./IndexFullData";
import { useQuotes } from "../market/useQuotes";
import { useScannerData } from "./home/hooks/useScannerData";
import { useOptionChainSnapshot } from "../hooks/useOptionChainSnapshot";
import { useDailyCandles } from "../hooks/useDailyCandles";
import { useIndexExpiries } from "../hooks/useIndexExpiries";
import { useCalendar } from "./home/hooks/useHomeFeeds.js";
import { nextExpiry, stockExpiryLine, holidayDates, istToday } from "../market/expiryBadge.js";
import { vixBand } from "./MarketsTopData";
import FiiDiiCard from "../components/FiiDiiCard";

import { useTheme } from "../theme/ThemeProvider";
// BreakoutPro - IndexFullPage.jsx
// Complete index intelligence page. Used by both Home and Markets.
// Sources: header + today's session - shared quote store (useQuotes);
// pivots, breadth, sectors - shared scanner store (/api/scanner-data prior-day levels);
// OI / PCR / max pain - nearest-expiry option chain (useOptionChainSnapshot);
// returns and 52-week range - real daily candles (procandles 1D); FII / DII - FiiDiiCard.
// Anything without a live answer says "Data unavailable". Nothing is invented.
// Pure black, green/red only for direction. Rules: no backtick, no triple-equals, ASCII.

function H(props){
  var T2 = useTheme().c.text2;
  return <div style={{fontSize:12,fontWeight:800,color:T2,letterSpacing:0.6,margin:"16px 0 9px"}}>{props.children}</div>;
}
function Box(props){
  var c = useTheme().c;
  return <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:16,padding:props.p==null?13:props.p}}>{props.children}</div>;
}
function NA(props){
  var c = useTheme().c;
  return <Box><div style={{fontSize:12,color:c.text2}}>{props.loading ? "Loading..." : "Data unavailable"}</div></Box>;
}
function isNum(v){ return typeof v == "number" && isFinite(v); }
function fmt(v, dp){ return isNum(v) ? v.toLocaleString("en-IN",{minimumFractionDigits:dp==null?2:dp,maximumFractionDigits:dp==null?2:dp}) : "--"; }
function fmtP(v){ return isNum(v) ? (v>=0?"+":"")+v.toFixed(2)+"%" : "--"; }

export default function IndexFullPage(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var c = theme.c;
  var BG = c.bg, CARD = c.card, BD = c.border, UP = c.up, DOWN = c.down, T1 = c.text1, T2 = c.text2, T3 = c.text3;

  var nkey = normIndexKey(props.idx || {});
  var about = INDEX_ABOUT[nkey];
  var qs = useQuotes([nkey, "VIX"]).quotes;
  var q = qs[nkey] || null;
  var vq = qs.VIX || null;
  var scan = useScannerData();
  var oc = useOptionChainSnapshot(nkey);
  var dc = useDailyCandles(nkey);
  var scanLoading = scan.state == "loading";
  // Dec 28 (his ask): the index's own expiry shows here (and on the stock option section), not on
  // Home: "NIFTY Expiry: 29 Dec, Tuesday, 1 day left (weekly)", from the exchange's expiry list.
  var exLists = useIndexExpiries();
  var cal = useCalendar();
  var exToday = istToday();
  var exHol = holidayDates(cal);
  var exNx = exLists[nkey] ? nextExpiry(exLists[nkey], exToday, exHol) : null;
  var exName = nkey == "BANKNIFTY" ? "BANK NIFTY" : nkey;
  var exLine = exNx ? stockExpiryLine(exName, exNx.date, exToday, exHol) : null;

  var ltp = q && isNum(q.price) ? q.price : null;
  var pct = q && isNum(q.changePct) ? q.changePct : null;
  var up = pct == null || pct >= 0;

  var lvl = (scan.levels || []).filter(function(l){ return l.type == "index" && l.sym == nkey; })[0] || null;
  var pv = lvl ? floorPivots(lvl.prevHigh, lvl.prevLow, lvl.prevClose) : null;
  var levelRows = pv ? [["R3",pv.r3,DOWN],["R2",pv.r2,DOWN],["R1",pv.r1,DOWN],["Pivot",pv.pivot,T2],["S1",pv.s1,UP],["S2",pv.s2,UP],["S3",pv.s3,UP]] : [];

  var s = oc.state == "ok" ? oc.summary : null;
  var breadth = nkey == "NIFTY" && scan.breadth && scan.breadth.total > 0 ? scan.breadth : null;
  var sectors = (scan.sectors || []).filter(function(x){ return isNum(x.chgPct); });
  var vix = vq && isNum(vq.price) ? vq.price : null;
  var band = vixBand(vix);
  var candles = dc.state == "ok" ? dc.candles : [];
  var rng = rangeOver(candles, 250);
  var rets = RETURN_PERIODS.map(function(r){ return { period:r[0], val:returnOver(candles, r[1]) }; }).filter(function(r){ return r.val != null; });
  var session = q ? [["Open",q.open],["High",q.high],["Low",q.low],["Prev Close",q.prevClose]].filter(function(r){ return isNum(r[1]); }) : [];

  return (
    <div style={{background:BG,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:40}}>

      {/* HEADER */}
      <div style={{background:BG,padding:"12px 16px",borderBottom:"1px solid "+BD,display:"flex",alignItems:"center",gap:12,position:"sticky",top:0,zIndex:10}}>
        <button onClick={props.onBack} style={{background:c.card2,border:"none",borderRadius:8,width:44,height:44,color:T1,fontSize:16,cursor:"pointer",flexShrink:0}}>&#8592;</button>
        <div style={{flex:1}}>
          <div style={{fontSize:18,fontWeight:900,color:T1}}>{about.label}</div>
          <div style={{fontSize:12,color:T2}}>Index Intelligence</div>
          {exLine ? <div data-testid="index-expiry-line" style={{fontSize:12.5,fontWeight:800,color:exLine.today ? c.warn : T1,marginTop:2}}>{exLine.text}{exNx.cycle ? " (" + exNx.cycle + ")" : ""}</div> : null}
        </div>
        <div style={{textAlign:"right"}}>
          {ltp != null ? (
            <div>
              <div style={{fontSize:18,fontWeight:900,fontFamily:"inherit",color:pct == null ? T1 : (up?UP:DOWN)}}>{fmt(ltp)}</div>
              <div style={{fontSize:12,fontWeight:700,color:pct == null ? T2 : (up?UP:DOWN)}}>{pct == null ? "" : fmtP(pct)}</div>
            </div>
          ) : <div style={{fontSize:12,color:T2}}>Data unavailable</div>}
        </div>
      </div>

      <div style={{padding:"16px"}}>

        {/* ABOUT */}
        <Box><div style={{fontSize:12,color:T1,lineHeight:1.6}}>{about.about}</div></Box>

        {/* TODAY'S SESSION (live quote) */}
        <H>TODAY'S SESSION</H>
        {session.length ? (
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {session.map(function(r){
              return (
                <div key={r[0]} style={{background:CARD,border:"1px solid "+BD,borderRadius:12,padding:"8px 12px",display:"flex",justifyContent:"space-between"}}>
                  <span style={{fontSize:12,color:T2}}>{r[0]}</span>
                  <span style={{fontSize:12,fontWeight:800,color:T1,fontFamily:"inherit"}}>{fmt(r[1])}</span>
                </div>
              );
            })}
          </div>
        ) : <NA/>}

        {/* SUPPORT / RESISTANCE - floor pivots from the prior session */}
        <H>PIVOT LEVELS{lvl && lvl.prevDate ? "  (FROM "+lvl.prevDate+")" : ""}</H>
        {levelRows.length ? (
          <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,overflow:"hidden"}}>
            {levelRows.map(function(r,i){
              return (
                <div key={i} style={{display:"flex",justifyContent:"space-between",padding:"8px 12px",borderBottom:i<levelRows.length-1?"1px solid "+BD:"none"}}>
                  <span style={{fontSize:12,color:r[2],fontWeight:700}}>{r[0]}</span>
                  <span style={{fontSize:12,fontWeight:800,color:T1,fontFamily:"inherit"}}>{fmt(r[1],0)}</span>
                </div>
              );
            })}
          </div>
        ) : <NA loading={scanLoading}/>}

        {/* OI / PCR / MAX PAIN - nearest expiry option chain */}
        <H>OPTIONS  &#8226;  OI ANALYSIS</H>
        {s ? (
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[["PCR (OI)",s.pcr!=null?s.pcr.toFixed(2):"--"],["Max Pain",fmt(s.maxPain,0)],["Highest Call OI",s.callWall?fmt(s.callWall.strike,0):"--"],["Highest Put OI",s.putWall?fmt(s.putWall.strike,0):"--"]].map(function(r,i){
              return (
                <div key={i} style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:"10px 12px"}}>
                  <div style={{fontSize:12,color:T2}}>{r[0]}</div>
                  <div style={{fontSize:14,fontWeight:800,color:T1,marginTop:4,fontFamily:"inherit"}}>{r[1]}</div>
                </div>
              );
            })}
          </div>
        ) : <NA loading={oc.state == "loading"}/>}

        {/* MARKET BREADTH - NIFTY 50 constituents only */}
        <H>MARKET BREADTH{breadth ? " (LARGE CAPS)" : ""}</H>
        {breadth ? (
          <Box>
            <div style={{display:"flex",gap:8}}>
              <div style={{flex:1,textAlign:"center"}}><div style={{fontSize:16,fontWeight:900,color:UP}}>{breadth.adv}</div><div style={{fontSize:12,color:T2}}>Advances</div></div>
              <div style={{flex:1,textAlign:"center"}}><div style={{fontSize:16,fontWeight:900,color:DOWN}}>{breadth.dec}</div><div style={{fontSize:12,color:T2}}>Declines</div></div>
              <div style={{flex:1,textAlign:"center"}}><div style={{fontSize:16,fontWeight:900,color:T2}}>{breadth.unch}</div><div style={{fontSize:12,color:T2}}>Unchanged</div></div>
            </div>
          </Box>
        ) : <NA loading={scanLoading && nkey == "NIFTY"}/>}

        {/* VIX IMPACT - live VIX + what that band usually means */}
        <H>INDIA VIX IMPACT</H>
        {vix != null ? (
          <Box>
            <div style={{fontSize:12,color:T1,lineHeight:1.6}}>India VIX <b style={{fontFamily:"inherit"}}>{fmt(vix)}</b>{band ? " - "+band.range+": "+band.mean : ""}</div>
          </Box>
        ) : <NA/>}

        {/* 52-WEEK RANGE - real daily candles */}
        <H>52-WEEK HIGH / LOW</H>
        {rng ? (
          <Box p={0}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:12,borderBottom:"1px solid "+BD}}>
              <div style={{fontSize:12,color:T2}}>52-Week High</div>
              <div style={{textAlign:"right"}}><div style={{fontSize:14,fontWeight:800,color:T1,fontFamily:"inherit"}}>{fmt(rng.high.v)}</div><div style={{fontSize:12,color:T3}}>{istDay(rng.high.t)}</div></div>
            </div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:12}}>
              <div style={{fontSize:12,color:T2}}>52-Week Low</div>
              <div style={{textAlign:"right"}}><div style={{fontSize:14,fontWeight:800,color:T1,fontFamily:"inherit"}}>{fmt(rng.low.v)}</div><div style={{fontSize:12,color:T3}}>{istDay(rng.low.t)}</div></div>
            </div>
          </Box>
        ) : <NA loading={dc.state == "loading"}/>}

        {/* RETURNS - real daily candles */}
        <H>RETURNS</H>
        {rets.length ? (
          <Box>
            {rets.map(function(r,i){
              return (
                <div key={i} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderBottom:i<rets.length-1?"1px solid "+BD:"none"}}>
                  <span style={{fontSize:12,color:T2}}>{r.period}</span>
                  <span style={{fontSize:12,fontWeight:800,color:r.val>=0?UP:DOWN,fontFamily:"inherit"}}>{fmtP(r.val)}</span>
                </div>
              );
            })}
          </Box>
        ) : <NA loading={dc.state == "loading"}/>}

        {/* SECTOR PERFORMANCE - NSE sector indices from the scanner feed */}
        <H>SECTOR PERFORMANCE</H>
        {sectors.length ? (
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {sectors.map(function(x){
              return (
                <div key={x.sym} style={{background:CARD,border:"1px solid "+BD,borderRadius:12,padding:"8px 12px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span style={{fontSize:12,color:T1,fontWeight:600}}>{x.sym}</span>
                  <span style={{fontSize:12,fontWeight:700,color:x.chgPct>=0?UP:DOWN}}>{fmtP(x.chgPct)}</span>
                </div>
              );
            })}
          </div>
        ) : <NA loading={scanLoading}/>}

        {/* FII / DII - NSE daily report */}
        <div style={{marginTop:16}}><FiiDiiCard/></div>

        {/* Dec 24 (his ask): no disclaimer box here; the one footer line covers every page. */}

      </div>
    </div>
  );
}
