import { memo, useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { FlatHead } from "../../components/flat/QuoteRow";
import { whyText, dealsCard } from "./homeWhyModel.js";
import { useBigDeals } from "./hooks/useHomeFeeds.js";
import { shell, Caption, ONE_LINE } from "./HomeRangeMoodRow";
import { HomeSheet } from "./HomeTopRows";

// BreakoutPro - home/HomeBottomFeatures.jsx
// Dec 25 (his ask), the bottom of Home (comes on scroll), two by two in the same cards as the top:
//   Smart Scanners | Options Intelligence
//   Smart Alerts   | Big Deals
// Big Deals (Bulk / Block): NSE / BSE publish the day's deals in the evening, so the card says
// "Updated <day>, 7:00 PM". During market time it shows the previous day's deals with "Today's
// deals come at 7 PM". A tap opens the list (biggest value first). Data from
// /api/market?action=deals (NSE, or the CSV the admin uploaded). No deals -> no Big Deals card.
// props: setTab, onOptions, onStock, wide
// Rules: no backtick, no triple-equals, ASCII only.

function Tile(props){
  var c = props.c, wide = props.wide;
  return (
    <button type="button" data-testid={props.testid} onClick={props.onClick} title={props.title} style={shell(c, wide)}>
      <Caption c={c} text={props.cap}/>
      <span style={Object.assign({display:"block",fontSize:wide ? 15 : 13,fontWeight:800,color:c.text1,marginTop:3}, ONE_LINE)}>{props.title}</span>
      <span style={{display:"block",fontSize:wide ? 13 : 11,fontWeight:600,color:c.text2,marginTop:2,lineHeight:1.35}}>{props.sub}</span>
      {props.extra || null}
    </button>
  );
}

function HomeBottomFeatures(props){
  var c = useTheme().c;
  var tx = whyText();
  var deals = dealsCard(useBigDeals(), tx, 20);
  var [open, setOpen] = useState(false);
  var go = props.setTab || function(){};
  var wide = props.wide;
  var top = deals ? deals.rows[0] : null;
  return (
    <section data-testid="home-bottom" aria-label="Features" style={{boxSizing:"border-box",width:"100%",minWidth:0,padding:wide ? "0 20px 14px" : "0 0 12px"}}>
      <FlatHead title="Features" pad={wide ? "18px 0 8px" : "16px 10px 8px"}/>
      <div style={{display:"grid",gridTemplateColumns:wide ? "repeat(4, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))",gap:wide ? 14 : 6,alignItems:"stretch",padding:wide ? 0 : "0 8px"}}>
        <Tile c={c} wide={wide} testid="home-f-scanners" cap="Scanner" title={tx.scanners} sub={tx.scannersSub} onClick={function(){ go("scan"); }}/>
        <Tile c={c} wide={wide} testid="home-f-options" cap="Options" title={tx.options} sub={tx.optionsSub} onClick={function(){ if(props.onOptions) props.onOptions(); else go("optionsintelpro"); }}/>
        <Tile c={c} wide={wide} testid="home-f-alerts" cap="Alerts" title={tx.alerts} sub={tx.alertsSub} onClick={function(){ go("alerts"); }}/>
        {deals ? (
          <Tile c={c} wide={wide} testid="home-deals" cap={tx.dealsSub} title={tx.deals} sub={deals.updated} onClick={function(){ setOpen(true); }}
            extra={top ? <span data-testid="home-deals-top" style={Object.assign({display:"block",fontSize:wide ? 12.5 : 10.5,fontWeight:700,color:c.text1,marginTop:3,fontVariantNumeric:"tabular-nums"}, ONE_LINE)}>{top.sym} <span style={{color:top.sell ? c.down : c.up}}>{top.side}</span> {top.value}</span> : null}/>
        ) : null}
      </div>
      {open && deals ? <DealsSheet c={c} tx={tx} d={deals} onClose={function(){ setOpen(false); }} onStock={props.onStock}/> : null}
    </section>
  );
}

function DealsSheet(props){
  var c = props.c, tx = props.tx, d = props.d;
  return (
    <HomeSheet c={c} testid="home-deals-sheet" title={tx.deals + " (" + tx.dealsSub + ")"} onClose={props.onClose}>
      <div data-testid="home-deals-updated" style={{fontSize:12,fontWeight:700,color:c.text3,marginBottom:4}}>{d.updated}</div>
      {d.wait ? <div data-testid="home-deals-wait" style={{fontSize:12,fontWeight:700,color:c.text2,marginBottom:6}}>{d.wait}</div> : null}
      {d.rows.map(function(r, i){
        return (
          <button key={i} type="button" data-testid="home-deal-row" onClick={function(){ if(props.onStock){ props.onClose(); props.onStock({ sym:r.sym }); } }}
            style={{display:"block",width:"100%",textAlign:"left",background:"none",border:"none",borderTop:"1px solid " + c.border2,padding:"8px 2px",cursor:"pointer",fontFamily:"inherit",minWidth:0}}>
            <span style={{display:"flex",alignItems:"baseline",gap:7,minWidth:0}}>
              <span style={{fontSize:13,fontWeight:800,color:c.text1}}>{r.sym}</span>
              <span style={{fontSize:10.5,fontWeight:800,color:r.sell ? c.down : c.up,textTransform:"uppercase"}}>{r.kind} {"\u2022"} {r.side}</span>
              <span style={{marginLeft:"auto",fontSize:12.5,fontWeight:800,color:c.text1,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{r.value}</span>
            </span>
            <span style={Object.assign({display:"block",fontSize:11.5,color:c.text2,marginTop:2,fontVariantNumeric:"tabular-nums"}, ONE_LINE)}>{r.client} {"\u2022"} {r.qty} @ {r.price}</span>
          </button>
        );
      })}
      <div style={{fontSize:10.5,color:c.text3,marginTop:8}}>Source: NSE / BSE bulk and block deals</div>
    </HomeSheet>
  );
}

export default memo(HomeBottomFeatures);
