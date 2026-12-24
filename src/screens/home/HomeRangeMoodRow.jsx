import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useFiiDii } from "../../state/fiiDiiFeed";
import { niftyRange, homeMood, rangeMoodText, fmtLevel } from "./homeRangeMoodModel";

// BreakoutPro - home/HomeRangeMoodRow.jsx
// Dec 24 (his ask): ONE row at the top of Home, right under the Top Securities strip, with two
// half cards of the same height:
//   Left  - Range Intelligence: "NIFTY in range" / "Resistance 26,250 . 70 pts away" ("away" left
//           out on a phone so the line fits) /
//           "Support 26,050" and a small range bar with a dot where the price is.
//   Right - Market Mood: "Neutral 55/100" (score colour 0-40 red, 41-60 yellow, 61-100 green)
//           and one reason line, e.g. "VIX easing . FII buying . BANKNIFTY weak".
// Rules (his): every text line stays on one line (the reason line at most two), a tap opens the
// Markets page (nothing expands on Home), and a card with no real data is not drawn at all.
// When neither card has data the row is not drawn.
// props: mm (the ONE market store: { data, mood }), setTab, wide (laptop / desktop padding)
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

var ONE_LINE = { whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" };

export default function HomeRangeMoodRow(props){
  var c = useTheme().c;
  var tx = rangeMoodText(useLang());
  var fd = useFiiDii();
  var data = props.mm ? props.mm.data : null;
  var range = niftyRange(data);
  var mood = homeMood(props.mm ? props.mm.mood : null, data, fd && fd.state == "live" ? fd.data : null);
  if(!range && !mood) return null;
  var go = function(){ if(props.setTab) props.setTab("markets"); };
  var both = range && mood;
  return (
    <section data-testid="home-range-mood" aria-label="NIFTY range and market mood"
      style={{display:"grid",gridTemplateColumns:both ? "minmax(0, 1fr) minmax(0, 1fr)" : "minmax(0, 1fr)",gap:props.wide ? 14 : 6,alignItems:"stretch",padding:props.wide ? "12px 20px 4px" : "10px 8px 8px",boxSizing:"border-box",width:"100%"}}>
      {range ? <RangeCard c={c} tx={tx} r={range} go={go} wide={props.wide}/> : null}
      {mood ? <MoodCard c={c} tx={tx} m={mood} go={go} wide={props.wide}/> : null}
    </section>
  );
}

function shell(c, wide){
  return {display:"flex",flexDirection:"column",alignItems:"stretch",width:"100%",minWidth:0,height:"100%",textAlign:"left",background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:wide ? "11px 14px" : "9px 9px",cursor:"pointer",fontFamily:"inherit",color:c.text1,boxSizing:"border-box"};
}

function Caption(props){
  return <span style={Object.assign({display:"block",fontSize:10.5,fontWeight:800,letterSpacing:0.4,textTransform:"uppercase",color:props.c.text3}, ONE_LINE)}>{props.text} <span aria-hidden="true">&#8250;</span></span>;
}

function RangeCard(props){
  var c = props.c, tx = props.tx, r = props.r;
  var head = { in_range:tx.inRange, near_res:tx.nearRes, near_sup:tx.nearSup, above_high:tx.aboveHigh, below_low:tx.belowLow }[r.state];
  var headCol = r.state == "above_high" ? c.up : (r.state == "below_low" ? c.down : c.text1);
  var resLine = r.res != null ? tx.res + " " + fmtLevel(r.res) + " \u2022 " + r.resPts + " pts" + (props.wide ? " " + tx.away : "") : tx.high3m + " " + fmtLevel(r.high3m);
  var supLine = r.sup != null ? tx.sup + " " + fmtLevel(r.sup) : tx.low3m + " " + fmtLevel(r.low3m);
  var small = { fontSize:props.wide ? 13 : 11, letterSpacing:props.wide ? 0 : -0.15, fontWeight:600, color:c.text2, marginTop:2, fontVariantNumeric:"tabular-nums" };
  return (
    <button type="button" data-testid="home-range-card" onClick={props.go} title={tx.rangeTitle} style={shell(c, props.wide)}>
      <Caption c={c} text={tx.rangeTitle}/>
      <span style={Object.assign({display:"block",fontSize:props.wide ? 15 : 13,fontWeight:800,color:headCol,marginTop:3}, ONE_LINE)}>{head}</span>
      <span style={Object.assign({display:"block"}, small, ONE_LINE)}>{resLine}</span>
      <span style={Object.assign({display:"block"}, small, ONE_LINE)}>{supLine}</span>
      <span aria-hidden="true" style={{display:"block",width:"100%",marginTop:"auto",paddingTop:9}}>
        <span data-testid="home-range-bar" style={{position:"relative",display:"block",width:"100%",height:6,borderRadius:3,background:c.border}}>
          <span style={{position:"absolute",top:-3,left:"calc(" + r.pos + "% - 6px)",width:12,height:12,borderRadius:6,background:c.blue,border:"2px solid " + c.card,boxSizing:"border-box"}}/>
        </span>
      </span>
    </button>
  );
}

function MoodCard(props){
  var c = props.c, tx = props.tx, m = props.m;
  var col = m.tone == "down" ? c.down : (m.tone == "up" ? c.up : c.gold);
  var reasons = m.reasons.map(function(k){ return tx[k]; }).join(" \u2022 ");
  return (
    <button type="button" data-testid="home-mood-card" onClick={props.go} title={tx.moodTitle} style={shell(c, props.wide)}>
      <Caption c={c} text={tx.moodTitle}/>
      <span style={Object.assign({display:"block",marginTop:3,fontVariantNumeric:"tabular-nums"}, ONE_LINE)}>
        <span data-testid="home-mood-word" style={{fontSize:props.wide ? 15 : 13,fontWeight:800,color:col}}>{tx[m.wordKey]}</span>
        <span style={{fontSize:props.wide ? 15 : 13,fontWeight:800,color:col,marginLeft:6}}>{m.score}<span style={{fontSize:props.wide ? 12 : 11,fontWeight:700,color:c.text3}}>/100</span></span>
      </span>
      {reasons ? <span data-testid="home-mood-reasons" style={{display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden",fontSize:props.wide ? 13 : 11,fontWeight:600,color:c.text2,marginTop:2,lineHeight:1.35}}>{reasons}</span> : null}
      <span aria-hidden="true" style={{display:"block",width:"100%",marginTop:"auto",paddingTop:9}}>
        <span style={{position:"relative",display:"block",width:"100%",height:6,borderRadius:3,background:c.border,overflow:"hidden"}}>
          <span style={{position:"absolute",left:0,top:0,bottom:0,width:m.score + "%",background:col,borderRadius:3}}/>
        </span>
      </span>
    </button>
  );
}
