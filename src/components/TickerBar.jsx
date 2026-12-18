import IndexStrip from "./IndexStrip";

// BreakoutPro - components/TickerBar.jsx
// The slim index ticker right below the phone header.
// Dec 18: the market status is now a small dot next to the logo in the
// header (MarketStatusDot), so this bar is just the index strip.
// props: mm (shared market feed), setTab.
// Rules: no backtick, no triple-equals, ASCII only.

export default function TickerBar(props){
  return (
    <div data-testid="ticker-bar" style={{display:"flex",alignItems:"center",gap:6,minWidth:0,width:"100%",boxSizing:"border-box"}}>
      <div style={{flex:1,minWidth:0,display:"flex"}}>
        <IndexStrip mm={props.mm} slim={true} setTab={props.setTab}/>
      </div>
    </div>
  );
}
