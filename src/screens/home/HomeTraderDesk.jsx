import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useTradingJournal } from "../../hooks/useTradingJournal";
import { deskStats, rupees } from "../../desk/deskModel";
import { deskText } from "../../desk/deskLang";
import { fmt } from "../../desk/mentorModel";
import { requestDesk } from "../../desk/deskNav";
import { FnTag, NUMF } from "./HomeUi";

// BreakoutPro - home/HomeTraderDesk.jsx
// One slim quick card for the Pro Trader Desk on the Market Intelligence
// Home: the trader's own Win Rate and Net P&L (from their saved trades, or a
// one-line invite when there are none) and two buttons, Log trade and Ask
// AI Mentor, that open the desk screen at that part. Terminal look: one
// slim bar (DSK code tag) that sits beside the Quick Access keys on laptop.
// props: setTab
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeTraderDesk(props){
  var c = useTheme().c;
  var tx = deskText(useLang());
  var st = deskStats(useTradingJournal().trades);
  var go = function(section){ requestDesk(section); if(props.setTab) props.setTab("prodesk"); };
  var btn = {background:"none",border:"1px solid "+c.border,borderRadius:4,padding:"5px 10px",fontSize:11,fontWeight:800,color:c.text1,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"};

  return (
    <div data-testid="home-trader-desk" style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",background:c.card,border:"1px solid "+c.border,borderBottom:"2px solid "+c.blue,borderRadius:4,padding:"5px 8px",minHeight:42,boxSizing:"border-box",width:"100%",minWidth:0}}>
      <div role="button" tabIndex={0} onClick={function(){ go("journal"); }}
        onKeyDown={function(e){ if(e.key == "Enter" || e.key == " "){ e.preventDefault(); go("journal"); } }}
        style={{flex:"1 1 180px",minWidth:0,cursor:"pointer",outline:"none"}}>
        <div style={{display:"flex",alignItems:"center",gap:6,fontSize:12,fontWeight:800,color:c.text1,whiteSpace:"nowrap",overflow:"hidden"}}><FnTag code="DSK"/>{tx.title}</div>
        {st.total ? (
          <div style={{display:"flex",gap:10,flexWrap:"wrap",fontSize:11,color:c.text2,marginTop:1,...NUMF}}>
            <span>{tx.winRate} <b style={{color:st.winRate >= 50 ? c.up : c.down}}>{st.winRate}%</b></span>
            <span>{tx.netPnl} <b style={{color:st.netPnl >= 0 ? c.up : c.down}}>{rupees(st.netPnl, true)}</b></span>
            <span>{fmt(tx.tradesN, { n:st.total })}</span>
          </div>
        ) : <div style={{fontSize:10,color:c.text2,marginTop:1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{tx.homeEmpty}</div>}
      </div>
      <div style={{display:"flex",gap:6,flexWrap:"nowrap"}}>
        <button type="button" onClick={function(){ go("log"); }} style={btn}>{tx.homeLog}</button>
        <button type="button" onClick={function(){ go("mentor"); }} style={Object.assign({}, btn, { background:c.blue, border:"1px solid "+c.blue, color:"#FFFFFF" })}>{tx.homeAsk}</button>
      </div>
    </div>
  );
}
