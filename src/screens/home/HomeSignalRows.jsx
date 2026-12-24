import { memo, useMemo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useMidcapMovers } from "../../state/liveFeeds";
import { hubText } from "./homeHubLang";
import { homeMovers } from "./homePulseModel";
import { swingPicks, swingTags, swingView } from "./swingModel.js";
import QuoteRow, { FlatHead } from "../../components/flat/QuoteRow";
import { quoteSubtitle } from "../../market/sectorOf";
import { useLiveRows } from "../../market/useLiveRows";

// BreakoutPro - home/HomeSignalRows.jsx
// Dec 24 (his ask, Bloomberg / Investing.com look): Live Breakout Signals and Bullish Swing Picks
// as ultra-clean borderless rows on Home (no card box, no badge stack):
//   left : bold symbol, then the scan time and "NSE &bull; sector"; one plain line of filter words
//   right: bold price, green / red % change under it
// A tap opens Range Intelligence. The section head links to the full Scanner / Swing screen
// (and Scalper Mode). Free plan: Swing shows ranks 1-2 and one plain locked line to the plans.
// DATA: the shared /api/scanner-data store (scan) and the mid-cap list pick the rows; Dec 24 (his ask)
// the price and % change come from the ONE live quote store (market/useLiveRows.js) with
// "Live 09:42" / "Close 23 Dec" beside it, the same number as Scanner and Watchlist. Nothing is invented.
// Filter results only (data, not a call).
// Dec 24 (his rule): no rows -> that section (heading, View all, Scalper link) is hidden; both empty
// -> nothing is drawn, not even the footnote.
// props: scan, onStock(sym), setTab, onScalp, isPrem, max, skip (symbols shown in Today's Breakouts)
// Rules: no backtick, no triple-equals, ASCII only.

function Words(props){
  var c = useTheme().c;
  if(!props.items.length) return null;
  return (
    <div style={{display:"flex",flexWrap:"wrap",gap:"2px 10px",minWidth:0}}>
      {props.items.map(function(w){ return <span key={w.t} style={{fontSize:11.5,fontWeight:700,color:w.col || c.text2,whiteSpace:"nowrap"}}>{w.t}</span>; })}
    </div>
  );
}

function Note(props){
  var c = useTheme().c;
  return <div style={{fontSize:13,color:c.text2,padding:"12px 14px",borderBottom:"1px solid " + c.border2}}>{props.children}</div>;
}

function HomeSignalRows(props){
  var c = useTheme().c;
  var tx = hubText(useLang());
  var mid = useMidcapMovers();
  var scan = props.scan || { state:"loading" };
  var go = props.setTab || function(){};
  var open = props.onStock || function(){};
  var max = props.max || 5;
  var day = scan.movers && scan.movers[0] ? scan.movers[0].date : null;
  var sig = useLiveRows(useMemo(function(){
    // Dec 24: stocks already listed in Today's Breakouts (props.skip) are not repeated here.
    var skip = props.skip || [];
    var src = skip.length ? Object.assign({}, scan, { rows:(scan.rows || []).filter(function(r){ return r && skip.indexOf(r.sym) < 0; }) }) : scan;
    return homeMovers(src, max).map(function(r){ return Object.assign({ date:day }, r); });
  }, [scan.rows, scan.movers, scan.levels, scan.state, max, (props.skip || []).join("|")]));
  var top = useMemo(function(){ return swingPicks(scan.movers, mid.movers); }, [scan.movers, mid.movers]);
  var view = swingView(top, !!props.isPrem);
  var swing = useLiveRows(useMemo(function(){ return view.open.slice(0, max); }, [top, props.isPrem, max]));

  function reason(x){
    if(x.k == "res") return { t:tx.res, col:c.up };
    if(x.k == "sup") return { t:tx.sup, col:c.down };
    if(x.k == "vol") return { t:(typeof x.v == "number" ? x.v.toFixed(1) + "x " : "") + tx.vol, col:c.warn };
    if(x.k == "gainer") return { t:"Top Gainer", col:c.text2 };
    if(x.k == "loser") return { t:"Top Loser", col:c.text2 };
    return { t:tx.cpr, col:c.text2 };
  }
  function row(r, words){
    var sub = quoteSubtitle(null, r.sym);
    return <QuoteRow key={r.sym} testid="home-signal-row" name={r.sym} tag={r.cap == "mid" ? "MID" : null} time={r.stamp} venue={sub.venue} live={!!r.live}
      price={r.ltp} change={r.change} pct={r.chgPct} onClick={function(){ open(r.sym); }} extra={<Words items={words}/>}/>;
  }

  // Dec 24 (his rule): a section with no rows is not drawn at all (heading, View all and the
  // Scalper link go with it); only the first load shows a short "Loading" line.
  var sigBody = null;
  if(scan.state == "loading" && !sig.length) sigBody = <Note>{tx.loading}</Note>;
  else if(sig.length) sigBody = sig.map(function(r){ return row(r, (r.reasons || []).slice(0, 2).map(reason)); });

  var loading = scan.state == "loading" && mid.state == "loading";
  var swBody = null;
  if(loading && !swing.length) swBody = <Note>Loading swing filters...</Note>;
  else if(swing.length) swBody = swing.map(function(r){ return row(r, swingTags(r).slice(0, 2).map(function(t){ return { t:t.t, col:t.k == "gainer" ? c.text2 : c.blue }; })); });
  var showSig = !!sigBody, showSwing = !!swBody || !!view.locked;
  if(!showSig && !showSwing) return null;

  var links = [{ label:"View all", onClick:function(){ go("scan"); } }];

  return (
    <div data-testid="home-signal-rows" style={{minWidth:0}}>
      {showSig ? <section data-testid="home-breakout-rows" aria-label="Live Breakout Signals">
        <FlatHead title="Live Breakout Signals" rule={true} links={links}/>
        {sigBody}
        {props.onScalp ? (
          <button type="button" data-testid="home-scalper-link" onClick={function(){ props.onScalp(); }}
            style={{display:"block",width:"100%",textAlign:"left",padding:"11px 14px",background:"none",border:"none",borderBottom:"1px solid " + c.border2,color:c.blue,fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>Open Scalper Mode &#8250;</button>
        ) : null}
      </section> : null}
      {showSwing ? <section data-testid="home-swing-rows" aria-label="Bullish Swing Picks" style={{marginTop:showSig ? 10 : 0}}>
        <FlatHead title="Bullish Swing Picks" rule={true} links={[{ label:"View all", onClick:function(){ go("swing"); } }]}/>
        {swBody}
        {view.locked ? (
          <button type="button" data-testid="home-swing-lock" onClick={function(){ go("sub"); }}
            style={{display:"flex",alignItems:"center",gap:8,width:"100%",padding:"12px 14px",background:"none",border:"none",borderBottom:"1px solid " + c.border2,color:c.text1,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit",textAlign:"left"}}>
            <span aria-hidden="true">&#128274;</span>
            <span style={{flex:1,minWidth:0}}>{view.locked} more with Pro</span>
            <span style={{color:"#FF7A1A",fontWeight:800,whiteSpace:"nowrap"}}>Get Pro &#8250;</span>
          </button>
        ) : null}
      </section> : null}
      <div style={{fontSize:11,color:c.text3,padding:"8px 14px 0"}}>Filter results from daily candles. Data only, not advice.</div>
    </div>
  );
}

export default memo(HomeSignalRows);
