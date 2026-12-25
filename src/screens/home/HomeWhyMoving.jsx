import { memo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { FlatHead } from "../../components/flat/QuoteRow";
import { whyText, whyLines, isoShort, istTodayIso } from "./homeWhyModel.js";
import { useWhyMoving, useWhyFor } from "./hooks/useHomeFeeds.js";

// BreakoutPro - home/HomeWhyMoving.jsx
// Dec 25 (his ask), the middle of Home: "Why is it moving?" - one card per stock that moved more
// than 3% today with higher volume (biggest move first), on Home itself (no other page). Built on
// the server (api/_lib/whyMoving.js) from only his four sources: NSE announcement, news headline
// (headline, source and link only), Big Deals, sector move. Card:
//   BOSCHLTD  -11.3%
//   Reason: Price adjusted for bonus shares.
//   Source: BSE Announcement, 10:42 AM
//   Volume: 4.7x normal
// No confirmed reason -> "No confirmed news yet. Reason not known." A weak headline is never a
// reason. A bonus / split price adjustment is not shown as a fall (neutral colour).
// No buy / target / tip words anywhere. No card -> the section is not drawn. English only.
// WhyCard is also used at the top of search (SearchScreen) and the stock page (StockRange).
// props: onStock, wide (PC: three columns; phone: one)
// Rules: no backtick, no triple-equals, ASCII only.

export var WHY_HOME_MAX = 5;

export function WhyCard(props){
  var c = useTheme().c;
  var tx = props.tx || whyText();
  var L = whyLines(props.card, tx);
  var col = L.adjusted ? c.text2 : (L.up ? c.up : c.down);
  var lab = { fontWeight:700, color:c.text3, marginRight:4 };
  var line = { fontSize:12.5, lineHeight:1.45, color:c.text2, marginTop:4, overflowWrap:"anywhere" };
  var open = props.onStock ? function(){ props.onStock({ sym:L.sym }); } : null;
  // Dec 25 (his ask, PC Home only): a short row - name, %, volume on the first line, then the reason
  // and its source. About half the height of the full card. The phone keeps the full card.
  if(props.compact){
    var sm = { fontSize:12, lineHeight:1.35, color:c.text2, marginTop:2, overflowWrap:"anywhere" };
    return (
      <article data-testid="why-card" data-sym={L.sym} data-adjusted={L.adjusted ? "1" : "0"} onClick={open || undefined}
        style={{background:c.card,border:"1px solid " + c.border,borderRadius:8,padding:"6px 10px",boxSizing:"border-box",minWidth:0,cursor:open ? "pointer" : "default"}}>
        <div style={{display:"flex",alignItems:"baseline",gap:8,minWidth:0}}>
          <span style={{fontSize:13,fontWeight:800,color:c.text1}}>{L.sym}</span>
          <span data-testid="why-pct" style={{fontSize:13,fontWeight:800,color:col,fontVariantNumeric:"tabular-nums"}}>{L.pct}</span>
          {L.volume ? <span data-testid="why-volume" style={{marginLeft:"auto",fontSize:11.5,fontWeight:700,color:c.text3,whiteSpace:"nowrap"}}>{tx.volume}: {L.volume}</span> : null}
        </div>
        <div data-testid="why-reason" style={sm}><span style={lab}>{tx.reason}:</span>{L.reason}</div>
        {L.source ? <div data-testid="why-source" style={Object.assign({}, sm, { color:c.text3 })}><span style={lab}>{tx.source}:</span>{L.source}
          {L.link ? <a href={L.link} target="_blank" rel="noopener noreferrer nofollow" onClick={function(e){ e.stopPropagation(); }} style={{marginLeft:8,color:c.blue,fontWeight:800,textDecoration:"none",whiteSpace:"nowrap"}}>{tx.openLink} &#8250;</a> : null}</div> : null}
      </article>
    );
  }
  return (
    <article data-testid="why-card" data-sym={L.sym} data-adjusted={L.adjusted ? "1" : "0"} onClick={open || undefined}
      style={{background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:"10px 12px",boxSizing:"border-box",minWidth:0,cursor:open ? "pointer" : "default"}}>
      <div style={{display:"flex",alignItems:"baseline",gap:10,minWidth:0}}>
        <span style={{fontSize:15,fontWeight:800,color:c.text1}}>{L.sym}</span>
        <span data-testid="why-pct" style={{fontSize:15,fontWeight:800,color:col,fontVariantNumeric:"tabular-nums"}}>{L.pct}</span>
      </div>
      <div data-testid="why-reason" style={line}><span style={lab}>{tx.reason}:</span>{L.reason}</div>
      {L.source ? (
        <div data-testid="why-source" style={line}>
          <span style={lab}>{tx.source}:</span>{L.source}
          {L.link ? <a href={L.link} target="_blank" rel="noopener noreferrer nofollow" onClick={function(e){ e.stopPropagation(); }}
            style={{marginLeft:8,color:c.blue,fontWeight:800,textDecoration:"none",fontSize:12,whiteSpace:"nowrap"}}>{tx.openLink} &#8250;</a> : null}
        </div>
      ) : null}
      {L.volume ? <div data-testid="why-volume" style={line}><span style={lab}>{tx.volume}:</span>{L.volume}</div> : null}
    </article>
  );
}

function HomeWhyMoving(props){
  var c = useTheme().c;
  var tx = whyText();
  var w = useWhyMoving();
  // Dec 25 (his ask): 5 stocks on Home, biggest move first (the server sorts them).
  var cards = w && Array.isArray(w.cards) ? w.cards.slice(0, WHY_HOME_MAX) : [];
  if(!cards.length) return null;
  var wide = props.wide;
  // Dec 25 (his ask): the name 16px bold, the day beside it in small grey.
  var title = tx.whyTitle;
  var sub = w.day && w.day != istTodayIso() ? isoShort(w.day) : null;
  return (
    <section data-testid="home-why" aria-label={tx.whyTitle} style={{boxSizing:"border-box",width:"100%",minWidth:0,padding:wide ? "0 20px" : 0}}>
      <FlatHead title={title} sub={sub} size={16} pad={wide ? "12px 0 6px" : "14px 10px 8px"}/>
      <div style={{display:"grid",gridTemplateColumns:wide ? "repeat(3, minmax(0, 1fr))" : "minmax(0, 1fr)",gap:wide ? 8 : 8,padding:wide ? 0 : "0 8px"}}>
        {cards.map(function(cd){ return <WhyCard key={cd.sym} card={cd} tx={tx} onStock={props.onStock} compact={wide}/>; })}
      </div>
    </section>
  );
}

// One stock's card (search and the stock page): the Home list card is used when the stock is in
// it, else the server builds one for this stock from the same four sources. Nothing known ->
// nothing drawn.
export function StockWhy(props){
  var list = useWhyMoving();
  var sym = props.sym ? String(props.sym).toUpperCase() : null;
  var fromList = list && Array.isArray(list.cards) ? list.cards.filter(function(cd){ return cd.sym == sym; })[0] : null;
  var one = useWhyFor(fromList ? null : sym);
  var card = fromList || (one && one.card ? one.card : null);
  if(!card) return null;
  return <div data-testid="stock-why" style={props.style || { marginBottom:10 }}><WhyCard card={card} onStock={props.onStock}/></div>;
}

export default memo(HomeWhyMoving);
