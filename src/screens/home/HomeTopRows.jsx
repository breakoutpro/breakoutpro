import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { whyText, expiryLine, resultsToday, resultsLine } from "./homeWhyModel.js";
import { useCalendar, useNow } from "./hooks/useHomeFeeds.js";
import { shell, Caption, WRAP, subLine } from "./HomeRangeMoodRow";

// BreakoutPro - home/HomeTopRows.jsx
// Dec 25 (his ask), the second half of the features row, in the same cards as Range | Mood:
//   Expiry Countdown: "NIFTY expiry: 2d 14h left" to 3:30 PM IST of the next NIFTY expiry (Dhan
//     list, NSE contract list when Dhan does not answer). A tap opens Options.
// Phone: one card per row; PC: the cards share the row, like Range | Mood | Breakouts above.
//   Results Today: "12 companies" from NSE's event calendar; a tap opens the list.
// His rule: a card with no real data is not drawn; a row with no card is not drawn.
// props: onOptions, onStock, setTab, wide
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeExpiryResultsRow(props){
  var c = useTheme().c;
  var tx = whyText();
  var now = useNow(30000);
  var cal = useCalendar();
  var [open, setOpen] = useState(false);
  var wide = props.wide;
  var ex = cal && cal.expiry && cal.expiry.status == "live" ? expiryLine(cal.expiry.items, now, tx) : null;
  var res = resultsToday(cal, now);
  var resText = resultsLine(res, tx);
  // Dec 25 (his ask): under the 16px card name, 12px grey lines.
  var big = Object.assign(subLine(c), { fontVariantNumeric:"tabular-nums" }, WRAP);
  var small = Object.assign({ display:"block", fontSize:12, fontWeight:600, color:c.text3, marginTop:1 }, WRAP);
  var cards = [];
  // Dec 25 (his ask, PC only): one line per card, and each card opens its own page (Expiry, Results).
  if(wide){
    var line = { display:"flex", alignItems:"baseline", gap:10, flexWrap:"wrap", minWidth:0 };
    var go = function(t){ return function(){ if(props.setTab) props.setTab(t); }; };
    if(ex) cards.push(
      <button key="e" type="button" data-testid="home-expiry-card" onClick={go("expirypage")} title={tx.expiryTitle} style={Object.assign({}, shell(c, true), { padding:"5px 12px" })}>
        <span style={line}><span style={{flexShrink:0}}><Caption c={c} text={tx.expiryTitle}/></span><span data-testid="home-expiry-text" style={{fontSize:12,fontWeight:700,color:c.text2,fontVariantNumeric:"tabular-nums"}}>{ex.text}</span><span style={{fontSize:12,fontWeight:600,color:c.text3}}>{ex.sub}</span></span>
      </button>
    );
    if(resText) cards.push(
      <button key="r" type="button" data-testid="home-results-card" onClick={go("resultspage")} title={tx.resultsTitle} style={Object.assign({}, shell(c, true), { padding:"5px 12px" })}>
        <span style={line}><span style={{flexShrink:0}}><Caption c={c} text={tx.resultsTitle}/></span><span data-testid="home-results-text" style={{fontSize:12,fontWeight:700,color:c.text2}}>{resText}</span></span>
      </button>
    );
  }
  if(ex && !wide){
    cards.push(
      <button key="e" type="button" data-testid="home-expiry-card" onClick={function(){ if(props.onOptions) props.onOptions(); }} title={tx.expiryTitle} style={shell(c, wide)}>
        <Caption c={c} text={tx.expiryTitle}/>
        <span data-testid="home-expiry-text" style={big}>{ex.text}</span>
        <span style={small}>{ex.sub}</span>
      </button>
    );
  }
  if(resText && !wide){
    cards.push(
      <button key="r" type="button" data-testid="home-results-card" onClick={function(){ setOpen(true); }} title={tx.resultsTitle} style={shell(c, wide)}>
        <Caption c={c} text={tx.resultsTitle}/>
        <span data-testid="home-results-text" style={big}>{resText}</span>
      </button>
    );
  }
  if(!cards.length) return null;
  return (
    <>
      <section data-testid="home-expiry-results" aria-label="Expiry countdown and results today"
        style={{display:"grid",gridTemplateColumns:wide ? "repeat(" + cards.length + ", minmax(0, 1fr))" : "minmax(0, 1fr)",gap:wide ? 10 : 8,alignItems:"stretch",padding:wide ? "8px 20px 2px" : "0 10px 8px",boxSizing:"border-box",width:"100%"}}>
        {cards}
      </section>
      {open ? <ResultsSheet c={c} tx={tx} list={res} onClose={function(){ setOpen(false); }} onStock={props.onStock}/> : null}
    </>
  );
}

// The list of today's results, in a sheet over Home (nothing expands on Home itself).
export function HomeSheet(props){
  var c = props.c;
  return (
    <div data-testid={props.testid} role="dialog" aria-label={props.title} onClick={props.onClose}
      style={{position:"fixed",inset:0,zIndex:300,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
      <div onClick={function(e){ e.stopPropagation(); }} style={{width:"100%",maxWidth:560,maxHeight:"75vh",overflowY:"auto",background:c.card,borderTop:"1px solid " + c.border,borderRadius:"12px 12px 0 0",padding:"14px 14px 20px",boxSizing:"border-box"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,marginBottom:6}}>
          <span style={{fontSize:16,fontWeight:900,color:c.text1}}>{props.title}</span>
          <button type="button" onClick={props.onClose} style={{background:"none",border:"1px solid " + c.border,borderRadius:6,padding:"5px 10px",color:c.text1,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Close</button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

function ResultsSheet(props){
  var c = props.c, tx = props.tx;
  return (
    <HomeSheet c={c} testid="home-results-sheet" title={tx.resultsTitle + " (" + props.list.length + ")"} onClose={props.onClose}>
      {props.list.map(function(r){
        return (
          <button key={r.symbol} type="button" onClick={function(){ if(props.onStock){ props.onClose(); props.onStock({ sym:r.symbol, name:r.company }); } }}
            style={{display:"block",width:"100%",textAlign:"left",background:"none",border:"none",borderTop:"1px solid " + c.border2,padding:"9px 2px",cursor:props.onStock ? "pointer" : "default",fontFamily:"inherit"}}>
            <span style={{display:"block",fontSize:13,fontWeight:800,color:c.text1}}>{r.symbol}</span>
            <span style={Object.assign({display:"block",fontSize:11.5,color:c.text2,marginTop:1}, WRAP)}>{r.company}{r.purpose ? " \u2022 " + r.purpose : ""}</span>
          </button>
        );
      })}
      <div style={{fontSize:10.5,color:c.text3,marginTop:8}}>Source: NSE event calendar</div>
    </HomeSheet>
  );
}

// Dec 28 (his new Home): Expiry Countdown moved into the feature cards (HomeFeatureCards.jsx). The
// phone keeps "Results Today" as before, under the news; the laptop Home has no room for it.
export function HomeResultsOnly(props){
  var c = useTheme().c;
  var tx = whyText();
  var now = useNow(30000);
  var cal = useCalendar();
  var [open, setOpen] = useState(false);
  var res = resultsToday(cal, now);
  var resText = resultsLine(res, tx);
  if(!resText) return null;
  return (
    <>
      <section data-testid="home-expiry-results" aria-label="Results today" style={{padding:"8px 10px 0",boxSizing:"border-box",width:"100%"}}>
        <button type="button" data-testid="home-results-card" onClick={function(){ setOpen(true); }} title={tx.resultsTitle} style={shell(c, false)}>
          <Caption c={c} text={tx.resultsTitle}/>
          <span data-testid="home-results-text" style={Object.assign(subLine(c), WRAP)}>{resText}</span>
        </button>
      </section>
      {open ? <ResultsSheet c={c} tx={tx} list={res} onClose={function(){ setOpen(false); }} onStock={props.onStock}/> : null}
    </>
  );
}
