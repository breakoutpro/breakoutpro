import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { traderText } from "./homeTraderLang";
import { FnTag, amber } from "./HomeUi";
import PRICE from "../../learn/priceaction";
import SCALP from "../../learn/scalping";
import GREEKS from "../../learn/greeks";
import RISK from "../../learn/risk";
import { readProgress, modulePercent } from "../../learn/learnProgress";
import { requestLearnModule } from "../../learn/learnNav";

// BreakoutPro - home/HomeQuickTiles.jsx
// Trader Modes panel of the Market Intelligence Home (Dec 18 2026). One
// compact panel with five tabs, so every kind of trader finds their own
// tools without extra boxes on Home:
//   Scalping  -> Scalper Mode, Breakout Scanner, Price Action Zones,
//                Alert Center, Chart & R:R, Paper Trading
//   F&O       -> Options Lab (onOptions), OI Analysis, Option Selling Hub,
//                Expiry Alerts, Sector & FII/DII, Market News
//   Swing     -> Pro Screener, Chart Patterns, Sector Rotation, Chart & R:R,
//                Smart Watchlist, Market News
//   Delivery  -> Stock Research, Portfolio, Dividends, IPO, Sector & FII/DII,
//                Market News
//   Learn     -> the 4 Learn modules (progress % from this device) that open
//                straight into the module, Trading Academy, Paper Trading
// Every key opens Breakout Pro's own screen (no other brands' names). The
// last tab picked is remembered on this device (bp_home_mode).
// props: setTab, onOptions, cols (grid columns, default 6)
// Rules: no backtick, no triple-equals, ASCII only.

var ICONS = {
  scan:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14v7M14 17.5h7",
  options:"M4 19V5M4 19h16M8 15l4-6 3 4 4-7",
  flow:"M3 12h4l3-8 4 16 3-8h4",
  news:"M4 5h13v14H4zM17 8h3v9a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4",
  chart:"M7 4v16M17 4v16M5 8h4v6H5zM15 10h4v5h-4z",
  academy:"M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5",
  bolt:"M13 2L4 14h7l-1 8 9-12h-7z",
  zone:"M3 7h18M3 17h18M6 12h12",
  bell:"M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  paper:"M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5",
  layers:"M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  clock:"M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7v5l3 2",
  eye:"M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
  rotate:"M20 12a8 8 0 1 1-3-6.2M20 4v5h-5",
  search:"M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM21 21l-6-6",
  pie:"M12 3v9h9A9 9 0 1 1 12 3zM15 3a6 6 0 0 1 6 6h-6z",
  coin:"M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM9 9h6M9 12h6M12 9v8",
  rocket:"M5 19l3-3M14 4c4 0 6 2 6 6l-7 7-6-6zM9 10l-4 1 3 3",
  book:"M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6M20 4v14h-6"
};

export var MODES = ["scalp", "fno", "swing", "delivery", "learn"];
var LEARN_MODS = [PRICE, SCALP, GREEKS, RISK];
var STORE = "bp_home_mode";

function savedMode(){
  try{ var m = localStorage.getItem(STORE); if(MODES.indexOf(m) >= 0) return m; }catch(e){}
  return "scalp";
}

// The keys shown for one trader mode. Exported for tests.
export function keysFor(mode, tx, c, go, onOptions, lang, prog){
  var opt = function(){ if(onOptions) onOptions(null); };
  var violet = "#8B5CF6", cyan = "#06B6D4", gold = "#EAB308";
  var chart = { id:"chart", code:"CHT", icon:"chart", t:"Chart & R:R", s:tx.kChart, col:cyan, act:function(){ go("chart"); }, extra:{ t:"R:R", act:function(){ go("tools"); } } };
  var news = { id:"news", code:"NWS", icon:"news", t:"Market News", s:tx.kNews, col:c.warn, act:function(){ go("news"); } };
  var flow = { id:"fiidii", code:"FLW", icon:"flow", t:"Sector & FII/DII", s:tx.kFlow, col:violet, act:function(){ go("fiidii"); } };
  var paper = { id:"paper", code:"PPR", icon:"paper", t:"Paper Trading", s:tx.kPaper, col:c.up, act:function(){ go("paper"); } };
  if(mode == "fno") return [
    { id:"options", code:"OPL", icon:"options", t:"Options Lab", s:tx.kOptions, col:c.blue, act:opt },
    { id:"oi", code:"OI", icon:"layers", t:"OI Analysis", s:tx.kOi, col:violet, act:function(){ go("oi"); } },
    { id:"optsellhub", code:"OSH", icon:"coin", t:"Option Selling Hub", s:tx.kOptSell, col:c.up, act:function(){ go("optsellhub"); } },
    { id:"expiryalerts", code:"EXP", icon:"clock", t:"Expiry Alerts", s:tx.kExpiry, col:c.down, act:function(){ go("expiryalerts"); } },
    flow, news
  ];
  if(mode == "swing") return [
    { id:"scan", code:"SCR", icon:"scan", t:"Pro Screener", s:tx.kScan, col:c.up, act:function(){ go("scan"); } },
    { id:"patterns", code:"PAT", icon:"chart", t:"Chart Patterns", s:tx.kPatterns, col:c.blue, act:function(){ go("patterns"); } },
    { id:"rotation", code:"ROT", icon:"rotate", t:"Sector Rotation", s:tx.kRotation, col:violet, act:function(){ go("rotation"); } },
    chart,
    { id:"smartwatch", code:"WCH", icon:"eye", t:"Smart Watchlist", s:tx.kWatch, col:gold, act:function(){ go("smartwatch"); } },
    news
  ];
  if(mode == "delivery") return [
    { id:"stockresearchpro", code:"RSH", icon:"search", t:"Stock Research", s:tx.kResearch, col:c.blue, act:function(){ go("stockresearchpro"); } },
    { id:"portfolio", code:"PFL", icon:"pie", t:"Portfolio", s:tx.kPortfolio, col:c.up, act:function(){ go("portfolio"); } },
    { id:"dividendtracker", code:"DIV", icon:"coin", t:"Dividends", s:tx.kDividend, col:gold, act:function(){ go("dividendtracker"); } },
    { id:"ipo", code:"IPO", icon:"rocket", t:"IPO", s:tx.kIpo, col:cyan, act:function(){ go("ipo"); } },
    flow, news
  ];
  if(mode == "learn"){
    var p = prog || {};
    var cols = [c.up, c.warn, c.blue, c.down];
    var mods = LEARN_MODS.map(function(m, i){
      var pc = modulePercent(p, m);
      var title = (lang == "te" && m.te && m.te.title) ? m.te.title : m.en.title;
      return { id:"learn-" + m.id, code:pc > 0 ? pc + "% " + tx.done : tx.start, icon:"book", t:title, s:tx.kModule,
        col:cols[i], pc:pc, act:function(){ requestLearnModule(m.id); go("learn"); } };
    });
    return mods.concat([
      { id:"academy", code:"ACD", icon:"academy", t:"Trading Academy", s:tx.kAcademy, col:gold, act:function(){ go("academy"); } },
      paper
    ]);
  }
  return [
    { id:"scalper", code:"SCL", icon:"bolt", t:"Scalper Mode", s:tx.kScalper, col:c.up, act:function(){ go("scalper"); } },
    { id:"breakoutscan", code:"BRK", icon:"scan", t:"Breakout Scanner", s:tx.kBreakout, col:c.blue, act:function(){ go("breakoutscan"); } },
    { id:"pazones", code:"PAZ", icon:"zone", t:"Price Action Zones", s:tx.kZones, col:violet, act:function(){ go("pazones"); } },
    { id:"alertcenterpro", code:"ALR", icon:"bell", t:"Alert Center", s:tx.kAlerts, col:c.warn, act:function(){ go("alertcenterpro"); } },
    chart, paper
  ];
}

export default function HomeQuickTiles(props){
  var c = useTheme().c;
  var lang = useLang();
  var tx = traderText(lang);
  var go = props.setTab || function(){};
  var cols = props.cols || 6;
  var [mode, setMode] = useState(savedMode);
  var pick = function(m){ setMode(m); try{ localStorage.setItem(STORE, m); }catch(e){} };
  var names = { scalp:tx.mScalp, fno:tx.mFno, swing:tx.mSwing, delivery:tx.mDelivery, learn:tx.mLearn };
  var descs = { scalp:tx.dScalp, fno:tx.dFno, swing:tx.dSwing, delivery:tx.dDelivery, learn:tx.dLearn };
  var keys = keysFor(mode, tx, c, go, props.onOptions, lang, mode == "learn" ? readProgress() : null);
  var am = amber(c);
  return (
    <div data-testid="home-quick-tiles" aria-label={tx.title} style={{minWidth:0,display:"flex",flexDirection:"column",gap:6,background:c.card,border:"1px solid "+c.border,borderRadius:4,padding:"6px 8px",boxSizing:"border-box"}}>
      <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>
        <FnTag code="MOD"/>
        <div role="tablist" aria-label={tx.pick} data-testid="home-trader-modes" style={{display:"flex",gap:4,overflowX:"auto",minWidth:0,flex:1,scrollbarWidth:"none"}}>
          {MODES.map(function(m){
            var on = m == mode;
            return (
              <button key={m} type="button" role="tab" aria-selected={on} data-testid={"home-mode-" + m} onClick={function(){ pick(m); }}
                style={{flexShrink:0,padding:"4px 10px",borderRadius:4,border:"1px solid "+(on ? c.blue : c.border),background:on ? c.blue : "transparent",color:on ? "#FFFFFF" : c.text2,fontSize:12,fontWeight:800,cursor:"pointer",lineHeight:"18px",whiteSpace:"nowrap"}}>{names[m]}</button>
            );
          })}
        </div>
      </div>
      <div data-testid="home-mode-desc" style={{fontSize:12,color:c.text2,lineHeight:1.35,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{descs[mode]}</div>
      <div role="tabpanel" style={{display:"grid",gridTemplateColumns:"repeat(" + cols + ", minmax(0, 1fr))",gap:6}}>
        {keys.map(function(t){
          return (
            <div key={t.id} role="button" tabIndex={0} onClick={t.act} title={t.t + " - " + t.s} data-testid={"home-key-" + t.id}
              onKeyDown={function(e){ if(e.key == "Enter" || e.key == " "){ e.preventDefault(); t.act(); } }}
              style={{display:"flex",alignItems:"center",gap:8,padding:"6px 8px",minHeight:44,background:c.card2 || c.card,border:"1px solid "+c.border,borderBottom:"2px solid "+t.col,borderRadius:4,cursor:"pointer",minWidth:0,boxSizing:"border-box",outline:"none"}}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.col} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}><path d={ICONS[t.icon]}/></svg>
              <span style={{display:"flex",flexDirection:"column",minWidth:0,flex:1}}>
                <span style={{fontSize:11,fontWeight:800,letterSpacing:0.4,color:t.pc > 0 ? t.col : am,whiteSpace:"nowrap"}}>{t.code}</span>
                <span style={{fontSize:12,fontWeight:800,color:c.text1,lineHeight:1.25,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.t}</span>
              </span>
              {t.extra ? (
                <button type="button" title={tx.kChart} onClick={function(e){ e.stopPropagation(); t.extra.act(); }}
                  style={{flexShrink:0,background:"none",border:"1px solid "+c.border,borderRadius:3,padding:"0 5px",fontSize:11,fontWeight:800,color:c.blue,cursor:"pointer",lineHeight:"18px"}}>{t.extra.t}</button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
