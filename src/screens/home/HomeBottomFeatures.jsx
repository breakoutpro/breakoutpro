import { memo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { whyText, dealsCard } from "./homeWhyModel.js";
import { useBigDeals } from "./hooks/useHomeFeeds.js";
import { IconScanner, IconOptions, IconAlerts, IconDeals } from "./homeIcons.jsx";

// BreakoutPro - home/HomeBottomFeatures.jsx
// Dec 25 (his ask), the bottom of Home (comes on scroll):
//   Smart Scanners | Options Intelligence | Smart Alerts  - one tap opens each screen
//   Big Deals (Bulk / Block) - NSE / BSE publish the day's deals in the evening, so the card says
//     "Updated <day>, 7:00 PM". During market time it shows the previous day's deals with
//     "Inna deals evening 7 ki vastayi". Biggest deals (by value) first. Data from
//     /api/market?action=deals (NSE, or the CSV the admin uploaded). No deals -> no card.
// Every icon in the one logo blue.
// props: setTab, onOptions, onStock, wide
// Rules: no backtick, no triple-equals, ASCII only.

var ONE = { whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" };

function Feature(props){
  var c = props.c;
  return (
    <button type="button" data-testid={props.testid} onClick={props.onClick}
      style={{display:"flex",flexDirection:props.wide ? "row" : "column",alignItems:props.wide ? "center" : "flex-start",gap:props.wide ? 12 : 6,minWidth:0,width:"100%",height:"100%",
        textAlign:"left",background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:props.wide ? "14px 16px" : "10px 9px",cursor:"pointer",fontFamily:"inherit",boxSizing:"border-box"}}>
      <span style={{width:props.wide ? 38 : 30,height:props.wide ? 38 : 30,borderRadius:8,background:"rgba(37,99,235,0.14)",display:"inline-flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{props.icon}</span>
      <span style={{minWidth:0,display:"block"}}>
        <span style={{display:"block",fontSize:props.wide ? 14.5 : 12,fontWeight:800,color:c.text1,lineHeight:1.25}}>{props.title}</span>
        <span style={{display:"block",fontSize:props.wide ? 12 : 10.5,fontWeight:500,color:c.text3,marginTop:2,lineHeight:1.3}}>{props.sub}</span>
      </span>
    </button>
  );
}

function DealsCard(props){
  var c = props.c, tx = props.tx, d = props.d, wide = props.wide;
  return (
    <section data-testid="home-deals" aria-label={tx.deals} style={{background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:wide ? "14px 16px" : "11px 10px",boxSizing:"border-box",minWidth:0}}>
      <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>
        <span style={{width:30,height:30,borderRadius:8,background:"rgba(37,99,235,0.14)",display:"inline-flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><IconDeals size={18}/></span>
        <span style={Object.assign({fontSize:wide ? 15 : 13.5,fontWeight:800,color:c.text1,minWidth:0}, ONE)}>{tx.deals}</span>
        <span data-testid="home-deals-updated" style={{marginLeft:"auto",fontSize:wide ? 12 : 10.5,fontWeight:700,color:c.text3,whiteSpace:"nowrap"}}>{d.updated}</span>
      </div>
      {d.wait ? <div data-testid="home-deals-wait" style={{marginTop:7,fontSize:11.5,fontWeight:700,color:c.gold}}>{d.wait}</div> : null}
      <div style={{display:wide ? "grid" : "block",gridTemplateColumns:wide ? "repeat(2, minmax(0, 1fr))" : undefined,columnGap:24,marginTop:4}}>
        {d.rows.map(function(r, i){
          return (
            <button key={i} type="button" data-testid="home-deal-row" onClick={function(){ if(props.onStock) props.onStock({ sym:r.sym }); }}
              style={{display:"block",width:"100%",textAlign:"left",background:"none",border:"none",borderTop:"1px solid " + c.border2,padding:"8px 0",cursor:"pointer",fontFamily:"inherit",minWidth:0}}>
              <span style={{display:"flex",alignItems:"baseline",gap:7,minWidth:0}}>
                <span style={{fontSize:13,fontWeight:800,color:c.text1}}>{r.sym}</span>
                <span style={{fontSize:10.5,fontWeight:800,color:r.sell ? c.down : c.up,textTransform:"uppercase"}}>{r.kind} {"\u2022"} {r.side}</span>
                <span style={{marginLeft:"auto",fontSize:12.5,fontWeight:800,color:c.text1,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{r.value}</span>
              </span>
              <span style={Object.assign({display:"block",fontSize:11.5,color:c.text2,marginTop:2,fontVariantNumeric:"tabular-nums"}, ONE)}>{r.client} {"\u2022"} {r.qty} @ {r.price}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function HomeBottomFeatures(props){
  var c = useTheme().c;
  var tx = whyText(useLang());
  var deals = dealsCard(useBigDeals(), tx, props.wide ? 6 : 5);
  var go = props.setTab || function(){};
  var wide = props.wide;
  var is = wide ? 22 : 18;
  return (
    <section data-testid="home-bottom" style={{padding:wide ? "20px 20px 14px" : "16px 8px 12px",boxSizing:"border-box",width:"100%",minWidth:0,display:"flex",flexDirection:"column",gap:wide ? 12 : 8}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3, minmax(0, 1fr))",gap:wide ? 12 : 6,alignItems:"stretch"}}>
        <Feature c={c} wide={wide} testid="home-f-scanners" icon={<IconScanner size={is}/>} title={tx.scanners} sub={tx.scannersSub} onClick={function(){ go("scan"); }}/>
        <Feature c={c} wide={wide} testid="home-f-options" icon={<IconOptions size={is}/>} title={tx.options} sub={tx.optionsSub} onClick={function(){ if(props.onOptions) props.onOptions(); else go("optionsintelpro"); }}/>
        <Feature c={c} wide={wide} testid="home-f-alerts" icon={<IconAlerts size={is}/>} title={tx.alerts} sub={tx.alertsSub} onClick={function(){ go("alerts"); }}/>
      </div>
      {deals ? <DealsCard c={c} tx={tx} d={deals} wide={wide} onStock={props.onStock}/> : null}
    </section>
  );
}

export default memo(HomeBottomFeatures);
