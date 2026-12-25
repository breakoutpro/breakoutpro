import { memo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { whyText, whyLines, fill, isoShort, istTodayIso } from "./homeWhyModel.js";
import { useWhyMoving, useWhyFor } from "./hooks/useHomeFeeds.js";
import { IconWhy, IconLink, ICON_BLUE } from "./homeIcons.jsx";

// BreakoutPro - home/HomeWhyMoving.jsx
// Dec 25 (his ask), the middle of Home: "Why is it moving?" - one card per stock that moved more
// than 3% today with higher volume (biggest move first), built on the server
// (api/_lib/whyMoving.js) from only his four sources: NSE announcement, news headline (headline,
// source and link only), Big Deals, sector move. No confirmed reason -> his line
// "Confirmed news ledu. Volume 4x perigindi. Reason inka telidu." with the real multiple.
//   RELIANCE +4.2%
//   Reason: ...
//   Source: NSE Announcement, 10:42 AM   (Open = NSE's file or the publisher's page, new tab)
//   Volume: Normal kanna 3x ekkuva
// No buy / target / tip words anywhere. No card -> the section is not drawn.
// WhyCard is also used at the top of search (SearchScreen) and the stock page (StockRange).
// props: onStock, wide, cols
// Rules: no backtick, no triple-equals, ASCII only.

export function WhyCard(props){
  var c = useTheme().c;
  var tx = props.tx || whyText(useLang());
  var L = whyLines(props.card, tx);
  var col = L.up ? c.up : c.down;
  var lab = { fontWeight:800, color:c.text3, marginRight:4 };
  var line = { fontSize:12.5, lineHeight:1.45, color:c.text2, marginTop:4, overflowWrap:"anywhere" };
  var open = props.onStock ? function(){ props.onStock({ sym:L.sym }); } : null;
  return (
    <article data-testid="why-card" data-sym={L.sym} onClick={open || undefined}
      style={{background:c.card,border:"1px solid " + c.border,borderLeft:"3px solid " + col,borderRadius:10,padding:"10px 12px",boxSizing:"border-box",minWidth:0,cursor:open ? "pointer" : "default"}}>
      <div style={{display:"flex",alignItems:"baseline",gap:8,minWidth:0}}>
        <span style={{fontSize:15,fontWeight:800,color:c.text1,letterSpacing:0.2}}>{L.sym}</span>
        <span data-testid="why-pct" style={{fontSize:15,fontWeight:800,color:col,fontVariantNumeric:"tabular-nums"}}>{L.pct}</span>
        {L.price ? <span style={{marginLeft:"auto",fontSize:12,fontWeight:600,color:c.text3,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{"\u20B9"}{L.price}</span> : null}
      </div>
      <div data-testid="why-reason" style={Object.assign({}, line, L.noReason ? { color:c.warn } : null)}><span style={lab}>{tx.reason}:</span>{L.reason}</div>
      {L.source ? (
        <div data-testid="why-source" style={Object.assign({}, line, { display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" })}>
          <span><span style={lab}>{tx.source}:</span>{L.source}</span>
          {L.link ? <a href={L.link} target="_blank" rel="noopener noreferrer nofollow" onClick={function(e){ e.stopPropagation(); }}
            style={{display:"inline-flex",alignItems:"center",gap:3,color:ICON_BLUE,fontWeight:700,textDecoration:"none",fontSize:12}}>{tx.openLink}<IconLink size={12}/></a> : null}
        </div>
      ) : null}
      {L.volume ? <div data-testid="why-volume" style={line}><span style={lab}>{tx.volume}:</span>{L.volume}</div> : null}
    </article>
  );
}

function HomeWhyMoving(props){
  var c = useTheme().c;
  var tx = whyText(useLang());
  var w = useWhyMoving();
  var cards = w && Array.isArray(w.cards) ? w.cards : [];
  if(!cards.length) return null;
  var wide = props.wide;
  var sub = w.day && w.day != istTodayIso() ? fill(tx.whySubDay, { d:isoShort(w.day) }) : tx.whySub;
  return (
    <section data-testid="home-why" aria-label={tx.whyTitle} style={{padding:wide ? "18px 20px 0" : "14px 8px 0",boxSizing:"border-box",width:"100%",minWidth:0}}>
      <div style={{display:"flex",alignItems:wide ? "center" : "flex-start",gap:7,margin:"0 2px 8px",flexWrap:wide ? "nowrap" : "wrap"}}>
        <IconWhy size={wide ? 20 : 18}/>
        <h2 style={{margin:0,fontSize:wide ? 19 : 17,fontWeight:800,color:c.text1,letterSpacing:0.1,whiteSpace:"nowrap"}}>{tx.whyTitle}</h2>
        <span style={{marginLeft:wide ? "auto" : 0,flexBasis:wide ? "auto" : "100%",fontSize:wide ? 12 : 11,fontWeight:600,color:c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",minWidth:0}}>{sub}</span>
      </div>
      <div style={{display:"grid",gridTemplateColumns:wide ? "repeat(" + (props.cols || 2) + ", minmax(0, 1fr))" : "minmax(0, 1fr)",gap:wide ? 12 : 8}}>
        {cards.map(function(cd){ return <WhyCard key={cd.sym} card={cd} tx={tx} onStock={props.onStock}/>; })}
      </div>
    </section>
  );
}

// One stock's card (search and the stock page, his ask: "Stock search chesina kuda ade card paina
// ravali"). The Home list card is used when the stock is in it, else the server builds one for
// this stock from the same four sources. Nothing known -> nothing drawn.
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
