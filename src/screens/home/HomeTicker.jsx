import { memo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { getMarketStatus } from "../../utils/marketStatus";
import { fmtPrice, changeText, changeDir } from "../../market/priceFormat.js";
import { tickerItems, whyText } from "./homeWhyModel.js";
import { useNow } from "./hooks/useHomeFeeds.js";

// BreakoutPro - home/HomeTicker.jsx
// Dec 25 (his ask): the LIVE ticker under the header: NIFTY and BANKNIFTY with points and percent,
// in the one format 25,331.80 \u25BC -194.20 (-0.76%). When the market is closed the pill says
// "Market Closed" (the price then is the last close). Prices come from the ONE app-wide market
// store (mm.data.indices); an index with no price is left out, both missing -> not drawn.
// props: mm, wide
// Rules: no backtick, no triple-equals, ASCII only.

function HomeTicker(props){
  var c = useTheme().c;
  var tx = whyText(useLang());
  useNow(30000);
  var items = tickerItems(props.mm ? props.mm.data : null);
  if(!items.length) return null;
  var st = getMarketStatus();
  var live = st.status == "open" || st.status == "muhurat";
  var wide = props.wide;
  var pill = (
    <span data-testid="home-ticker-state" data-live={live ? "1" : "0"} style={{display:"inline-flex",alignItems:"center",gap:5,flexShrink:0,padding:wide ? "3px 8px" : "4px 7px",borderRadius:wide ? 20 : 8,
      background:live ? "rgba(34,197,94,0.14)" : c.card2 || c.card,border:"1px solid " + (live ? "rgba(34,197,94,0.45)" : c.border),fontSize:wide ? 10.5 : 10,lineHeight:1.2,fontWeight:800,letterSpacing:0.3,color:live ? c.up : c.text2,
      whiteSpace:wide ? "nowrap" : "normal",maxWidth:wide ? "none" : 70,textAlign:"left"}}>
      <span style={{width:6,height:6,borderRadius:3,flexShrink:0,background:live ? c.up : c.text3,animation:live ? "bp-pulse 2s infinite" : "none"}}/>
      {live ? tx.live : tx.closed}
    </span>
  );
  return (
    <section data-testid="home-ticker" aria-label="NIFTY and BANKNIFTY" style={{display:"flex",alignItems:"center",gap:wide ? 22 : 10,padding:wide ? "10px 20px" : "8px 10px",borderBottom:"1px solid " + c.border,boxSizing:"border-box",width:"100%",minWidth:0}}>
      {pill}
      <div style={{display:"grid",gridTemplateColumns:"repeat(" + items.length + ", minmax(0, 1fr))",gap:wide ? 28 : 10,flex:1,minWidth:0}}>
        {items.map(function(it){
          var dir = changeDir(it.change, it.pct);
          var col = dir > 0 ? c.up : (dir < 0 ? c.down : c.text2);
          var ch = changeText(it.change, it.pct, it.price);
          if(wide){
            return (
              <div key={it.key} data-testid="home-ticker-item" style={{display:"flex",alignItems:"baseline",gap:10,minWidth:0,whiteSpace:"nowrap",overflow:"hidden",fontVariantNumeric:"tabular-nums"}}>
                <span style={{fontSize:12,fontWeight:800,color:c.text3,letterSpacing:0.3}}>{it.label}</span>
                <span style={{fontSize:16,fontWeight:800,color:c.text1}}>{fmtPrice(it.price)}</span>
                <span style={{fontSize:13,fontWeight:700,color:col}}>{ch}</span>
              </div>
            );
          }
          return (
            <div key={it.key} data-testid="home-ticker-item" style={{minWidth:0,lineHeight:1.25,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap",overflow:"hidden"}}>
              <div style={{fontSize:10,fontWeight:800,color:c.text3,letterSpacing:0.3}}>{it.label}</div>
              <div style={{fontSize:14,fontWeight:800,color:c.text1,overflow:"hidden",textOverflow:"ellipsis"}}>{fmtPrice(it.price)}</div>
              <div style={{fontSize:11,fontWeight:700,color:col,overflow:"hidden",textOverflow:"ellipsis",letterSpacing:-0.1}}>{ch}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default memo(HomeTicker);
