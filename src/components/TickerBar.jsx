import IndexStrip from "./IndexStrip";
import MarketStatusDot from "./MarketStatusDot";

// BreakoutPro - components/TickerBar.jsx
// The ticker sub-bar right below the phone header: the market status pill
// (Open / Closed, NSE session in IST) followed by the slim index ticker.
// The pill lives here, not in the header, so the phone header never
// overflows. props: mm (shared market feed), setTab.
// Rules: no backtick, no triple-equals, ASCII only.

export default function TickerBar(props){
  return (
    <div data-testid="ticker-bar" style={{display:"flex",alignItems:"center",gap:6,minWidth:0,width:"100%",boxSizing:"border-box"}}>
      <MarketStatusDot compact={true} fontSize={11}/>
      <div style={{flex:1,minWidth:0,display:"flex"}}>
        <IndexStrip mm={props.mm} slim={true} setTab={props.setTab}/>
      </div>
    </div>
  );
}
