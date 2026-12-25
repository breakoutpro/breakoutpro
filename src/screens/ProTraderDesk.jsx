import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useLang, setLang, englishOnly } from "../i18n/translations";
import { useSharedMood } from "../state/sharedMood";
import { useMarketMood } from "../hooks/useMarketMood";
import { useLiveScanner, nseSessionOpen } from "../state/liveFeeds";
import { useOptionChainSnapshot } from "../hooks/useOptionChainSnapshot";
import { useTradingJournal } from "../hooks/useTradingJournal";
import { SETUPS, TAGS, PLAN_TAG, autoPnl, tradeInput, deskStats, rupees } from "../desk/deskModel";
import { niftyAnswer, sectorAnswer, rrAnswer, vixAnswer, optionsAnswer, journalAnswer, fmt, QUESTIONS } from "../desk/mentorModel";
import { deskText } from "../desk/deskLang";
import { takeDesk } from "../desk/deskNav";

// BreakoutPro - screens/ProTraderDesk.jsx
// Pro Trader Desk (Dec 2026): one screen with two parts.
//   Journal   - log an intraday / options trade (symbol, setup type, side,
//               entry, exit, qty or P&L, emotion / mistake tag) and see Win
//               Rate %, Net P&L, Best Performing Setup and Top Mistake to
//               Avoid, all worked out from the trader's own trades. Saved on
//               the device in the same list as the Trading Journal.
//   AI Mentor - quick questions answered at once from the live data the app
//               already has: index quotes, the NIFTY 50 scan (CPR levels,
//               breadth, sectors) and the Dhan option chain. English, Telugu
//               and Hindi. Missing data says "Data unavailable".
// Education and analysis only, never a buy or sell call.
// props: onBack
// Rules: no backtick, no triple-equals, ASCII only.

var LANG_CHIPS = [
  { code:"en", label:"English" },
  { code:"te", label:"\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41" },
  { code:"hi", label:"\u0939\u093f\u0928\u094d\u0926\u0940" }
];
// Dec 25 (his ask): English only.
LANG_CHIPS = englishOnly(LANG_CHIPS);

function toneCol(c, tone){
  if(tone == "up") return c.up;
  if(tone == "down") return c.down;
  if(tone == "warn") return "#EAB308";
  if(tone == "na") return c.text3;
  return c.blue;
}

function dayLabel(d){
  var t = new Date(String(d) + "T12:00:00+05:30");
  if(!isFinite(t.getTime())) return null;
  try { return t.toLocaleDateString("en-IN", { day:"numeric", month:"short", timeZone:"Asia/Kolkata" }); } catch(e){ return String(d); }
}

function istTime(ms){
  var d = new Date(ms + 19800000);
  var h = d.getUTCHours(), m = d.getUTCMinutes();
  return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
}

export default function ProTraderDesk(props){
  var shared = useSharedMood();
  if(shared) return <DeskView {...props} mm={shared}/>;
  return <OwnFeed {...props}/>;
}

function OwnFeed(props){
  var mm = useMarketMood();
  return <DeskView {...props} mm={mm}/>;
}

function DeskView(props){
  var c = useTheme().c;
  var lang = useLang();
  var tx = deskText(lang);
  var journal = useTradingJournal();
  var stats = deskStats(journal.trades);
  var first = useState(function(){ return takeDesk(); })[0];
  var [view, setView] = useState(first == "mentor" ? "mentor" : "journal");

  return (
    <div data-testid="pro-trader-desk" style={{background:c.bg,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:90,color:c.text1}}>
      <div style={{background:c.card,padding:"10px 14px",borderBottom:"1px solid "+c.border,display:"flex",alignItems:"center",gap:10}}>
        <button type="button" onClick={props.onBack} aria-label="Back" style={{background:"none",border:"1px solid "+c.border,borderRadius:8,width:40,height:40,color:c.text1,fontSize:16,cursor:"pointer",flexShrink:0}}>&#8592;</button>
        <div style={{minWidth:0,flex:1}}>
          <div style={{fontSize:16,fontWeight:900,color:c.text1}}>{tx.title}</div>
          <div style={{fontSize:11,color:c.text2}}>{tx.sub}</div>
        </div>
        <div style={{display:"flex",gap:4,flexShrink:0}}>
          {LANG_CHIPS.map(function(l){
            var on = lang == l.code;
            return <button key={l.code} type="button" aria-pressed={on} onClick={function(){ setLang(l.code); }}
              style={{background:on ? c.blue : "none",border:"1px solid "+(on ? c.blue : c.border),borderRadius:14,padding:"4px 8px",fontSize:11,fontWeight:800,color:on ? "#FFFFFF" : c.text2,cursor:"pointer",fontFamily:"inherit"}}>{l.label}</button>;
          })}
        </div>
      </div>

      <div style={{maxWidth:980,margin:"0 auto",padding:"12px 14px"}}>
        <div role="tablist" style={{display:"flex",gap:6,marginBottom:12,background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:4}}>
          {[["journal", tx.tabJournal], ["mentor", tx.tabMentor]].map(function(t){
            var on = view == t[0];
            return <button key={t[0]} type="button" role="tab" aria-selected={on} onClick={function(){ setView(t[0]); }}
              style={{flex:1,background:on ? c.blue : "none",border:"none",borderRadius:9,padding:"10px 8px",fontSize:13,fontWeight:800,color:on ? "#FFFFFF" : c.text2,cursor:"pointer",fontFamily:"inherit"}}>{t[1]}</button>;
          })}
        </div>

        {view == "journal"
          ? <JournalPanel tx={tx} journal={journal} stats={stats} openForm={first == "log"}/>
          : <MentorPanel tx={tx} mm={props.mm} stats={stats}/>}

        <div style={{fontSize:11,color:c.text3,lineHeight:1.5,marginTop:14,textAlign:"center"}}>{tx.disclaimer}</div>
      </div>
    </div>
  );
}

// ---- Journal ---------------------------------------------------------------

function StatTile(p){
  var c = useTheme().c;
  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:"10px 12px",minWidth:0}}>
      <div style={{fontSize:10,fontWeight:800,color:c.text3,letterSpacing:0.3}}>{p.label}</div>
      <div style={{fontSize:18,fontWeight:900,color:p.col || c.text1,marginTop:4,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",fontVariantNumeric:"tabular-nums"}}>{p.value}</div>
      <div style={{fontSize:11,color:c.text2,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.sub}</div>
    </div>
  );
}

function Chips(p){
  var c = useTheme().c;
  return (
    <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
      {p.items.map(function(it){
        var on = p.value == it;
        return <button key={it} type="button" aria-pressed={on} onClick={function(){ p.onPick(on && p.clearable ? null : it); }}
          style={{background:on ? (p.col || c.blue) : "none",border:"1px solid "+(on ? (p.col || c.blue) : c.border),borderRadius:16,padding:"6px 11px",fontSize:12,fontWeight:800,color:on ? "#FFFFFF" : c.text1,cursor:"pointer",fontFamily:"inherit"}}>{p.names && p.names[it] ? p.names[it] : it}</button>;
      })}
    </div>
  );
}

function JournalPanel(p){
  var c = useTheme().c;
  var tx = p.tx, st = p.stats, journal = p.journal;
  var [open, setOpen] = useState(!!p.openForm);
  var [armed, setArmed] = useState(null);
  var none = !st.total;

  var tiles = [
    { label:tx.winRate, value:st.winRate != null ? st.winRate + "%" : "--", sub:none ? tx.noTrades : fmt(tx.tradesN, { n:st.total }) + " | " + st.wins + "W " + st.losses + "L",
      col:st.winRate == null ? c.text3 : (st.winRate >= 50 ? c.up : c.down) },
    { label:tx.netPnl, value:st.netPnl != null ? rupees(st.netPnl, true) : "--", sub:none ? tx.noTrades : fmt(tx.tradesN, { n:st.total }),
      col:st.netPnl == null ? c.text3 : (st.netPnl >= 0 ? c.up : c.down) },
    { label:tx.bestSetup, value:st.bestSetup ? (tx.setupNames[st.bestSetup.name] || st.bestSetup.name) : "--",
      sub:st.bestSetup ? fmt(tx.bestLine, { w:st.bestSetup.winRate, p:rupees(st.bestSetup.net, true) }) : tx.none, col:c.text1 },
    { label:tx.topMistake, value:st.topMistake ? (tx.tagNames[st.topMistake.tag] || st.topMistake.tag) : "--",
      sub:st.topMistake ? fmt(tx.mistakeLine, { n:st.topMistake.count, p:rupees(st.topMistake.net, true) }) : tx.none, col:st.topMistake ? c.warn : c.text1 }
  ];

  return (
    <div>
      <div data-testid="desk-stats" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",gap:8,marginBottom:12}}>
        {tiles.map(function(t){ return <StatTile key={t.label} {...t}/>; })}
      </div>
      {st.planRate ? <div style={{fontSize:12,color:c.text2,marginBottom:10}}>{fmt(tx.jPlan, { w:st.planRate.winRate, n:st.planRate.trades })}</div> : null}

      {open
        ? <TradeForm tx={tx} onCancel={function(){ setOpen(false); }} onSave={function(t){ journal.addTrade(t); setOpen(false); }}/>
        : <button type="button" onClick={function(){ setOpen(true); }} style={{width:"100%",background:c.blue,border:"none",borderRadius:12,padding:"12px 16px",color:"#FFFFFF",fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:"inherit",marginBottom:12}}>{tx.logTrade}</button>}

      <div style={{fontSize:12,fontWeight:800,color:c.text2,margin:"4px 2px 8px"}}>{tx.recent}</div>
      {none ? (
        <div style={{background:c.card,border:"1px dashed "+c.border,borderRadius:12,padding:14,fontSize:12,color:c.text2}}>{tx.emptyJournal}</div>
      ) : (
        <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,overflow:"hidden"}}>
          {journal.trades.slice(0, 30).map(function(t, i){
            var p2 = typeof t.pnl == "number" && isFinite(t.pnl) ? t.pnl : null;
            var setup = t.setup || t.strategy || "";
            var tag = t.emotion || ((t.mistakeTags || [])[0]) || "";
            var isArmed = armed == t.id;
            return (
              <div key={t.id} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderTop:i ? "1px solid "+c.border : "none"}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:800,color:c.text1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{t.symbol} <span style={{fontSize:11,fontWeight:700,color:c.text3}}>{t.side || ""}</span></div>
                  <div style={{fontSize:11,color:c.text2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>
                    {(tx.setupNames[setup] || setup)}{tag ? " | " + (tx.tagNames[tag] || tag) : ""}{t.date ? " | " + t.date : ""}
                  </div>
                </div>
                <div style={{fontSize:13,fontWeight:900,color:p2 == null ? c.text3 : (p2 >= 0 ? c.up : c.down),fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{rupees(p2, true)}</div>
                <button type="button" aria-label={tx.confirmDelete} title={tx.confirmDelete}
                  onClick={function(){ if(isArmed){ journal.deleteTrade(t.id); setArmed(null); } else setArmed(t.id); }}
                  style={{background:isArmed ? c.down : "none",border:"1px solid "+(isArmed ? c.down : c.border),borderRadius:8,minWidth:32,height:32,color:isArmed ? "#FFFFFF" : c.text3,fontSize:isArmed ? 10 : 14,fontWeight:800,cursor:"pointer",fontFamily:"inherit",padding:"0 6px"}}>{isArmed ? tx.confirmDelete : "\u00d7"}</button>
              </div>
            );
          })}
        </div>
      )}
      <div style={{fontSize:11,color:c.text3,marginTop:8}}>{tx.deviceNote}</div>
    </div>
  );
}

function TradeForm(p){
  var c = useTheme().c;
  var tx = p.tx;
  var today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  var [f, setF] = useState({ symbol:"", setup:null, side:"Buy", entry:"", exit:"", qty:"", pnl:"", tag:null, date:today });
  var [pnlTyped, setPnlTyped] = useState(false);
  var [err, setErr] = useState(null);

  function set(k, v){
    var n = Object.assign({}, f);
    n[k] = v;
    if(!pnlTyped && (k == "entry" || k == "exit" || k == "qty" || k == "side")){
      var a = autoPnl(n.entry, n.exit, n.qty, n.side);
      n.pnl = a != null ? String(a) : "";
    }
    setF(n);
    setErr(null);
  }
  function save(){
    var r = tradeInput(f);
    if(!r.ok){ setErr(r.error); return; }
    p.onSave(r.trade);
  }
  var inp = {width:"100%",background:c.bg,border:"1px solid "+c.border,borderRadius:10,padding:"10px 10px",color:c.text1,fontSize:14,fontFamily:"inherit",boxSizing:"border-box"};
  var lab = {fontSize:11,fontWeight:800,color:c.text2,display:"block",margin:"10px 0 6px"};
  var ERR = { symbol:tx.errSymbol, setup:tx.errSetup, prices:tx.errPrices, pnl:tx.errPnl };

  return (
    <div data-testid="desk-trade-form" style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:"4px 12px 12px",marginBottom:12}}>
      <label style={lab}>{tx.symbol}</label>
      <input style={inp} type="text" value={f.symbol} placeholder={tx.symbolPh} onChange={function(e){ set("symbol", e.target.value); }}/>
      <label style={lab}>{tx.setup}</label>
      <Chips items={SETUPS} value={f.setup} names={tx.setupNames} onPick={function(v){ set("setup", v); }}/>
      <label style={lab}>{tx.side}</label>
      <Chips items={["Buy", "Sell"]} value={f.side} names={{ Buy:tx.buy, Sell:tx.sell }} onPick={function(v){ set("side", v || "Buy"); }}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3, minmax(0, 1fr))",gap:8}}>
        <div><label style={lab}>{tx.entry}</label><input style={inp} type="number" inputMode="decimal" value={f.entry} onChange={function(e){ set("entry", e.target.value); }}/></div>
        <div><label style={lab}>{tx.exit}</label><input style={inp} type="number" inputMode="decimal" value={f.exit} onChange={function(e){ set("exit", e.target.value); }}/></div>
        <div><label style={lab}>{tx.qty}</label><input style={inp} type="number" inputMode="numeric" value={f.qty} onChange={function(e){ set("qty", e.target.value); }}/></div>
      </div>
      <label style={lab}>{tx.pnl}</label>
      <input style={inp} type="number" inputMode="decimal" value={f.pnl} onChange={function(e){ setPnlTyped(e.target.value != ""); set("pnl", e.target.value); }}/>
      <div style={{fontSize:10,color:c.text3,marginTop:4}}>{tx.pnlHint}</div>
      <label style={lab}>{tx.tag}</label>
      <Chips items={TAGS} value={f.tag} names={tx.tagNames} clearable={true} col={f.tag == PLAN_TAG ? c.up : c.warn} onPick={function(v){ set("tag", v); }}/>
      {err ? <div role="alert" style={{fontSize:12,fontWeight:700,color:c.down,marginTop:10}}>{ERR[err]}</div> : null}
      <div style={{display:"flex",gap:8,marginTop:12}}>
        <button type="button" onClick={save} style={{flex:1,background:c.blue,border:"none",borderRadius:10,padding:"11px 12px",color:"#FFFFFF",fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>{tx.save}</button>
        <button type="button" onClick={p.onCancel} style={{background:"none",border:"1px solid "+c.border,borderRadius:10,padding:"11px 14px",color:c.text2,fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>{tx.cancel}</button>
      </div>
    </div>
  );
}

// ---- AI Mentor -------------------------------------------------------------

function MentorPanel(p){
  var c = useTheme().c;
  var tx = p.tx;
  var mm = p.mm || {};
  var scan = useLiveScanner();
  var opt = useOptionChainSnapshot("NIFTY");
  var [q, setQ] = useState(null);
  var [askedAt, setAskedAt] = useState(null);
  var [rr, setRr] = useState({ entry:"", stop:"", target:"", qty:"" });
  var [rrRun, setRrRun] = useState(null);

  function ask(k){ setQ(k); setAskedAt(Date.now()); }

  var idx = mm.data && mm.data.indices ? mm.data.indices : {};
  var scanDay = (scan.sectors && scan.sectors[0] && scan.sectors[0].date) || null;
  (scan.levels || []).forEach(function(l){ if(l && l.sym == "NIFTY" && l.prevDate) scanDay = l.prevDate; });
  var scanDate = scanDay ? dayLabel(scanDay) : null;
  var data = { idx:idx, levels:scan.levels, breadth:scan.breadth, sectors:scan.sectors, benchmark:scan.benchmark, opt:opt.summary, sym:"NIFTY" };
  var ans = null, waiting = false;
  if(q == "nifty"){ ans = niftyAnswer(data, tx); waiting = !ans.ok && (mm.status == "loading" || scan.state == "loading"); }
  else if(q == "sector"){ ans = sectorAnswer(data, tx); waiting = !ans.ok && scan.state == "loading"; }
  else if(q == "vix"){ ans = vixAnswer(data, tx); waiting = !ans.ok && mm.status == "loading"; }
  else if(q == "options"){ ans = optionsAnswer(data, tx); waiting = !ans.ok && opt.state == "loading"; }
  else if(q == "journal"){ ans = journalAnswer(p.stats, tx); }
  else if(q == "rr" && rrRun){ ans = rrAnswer(rrRun, p.stats, tx); }

  var inp = {width:"100%",background:c.bg,border:"1px solid "+c.border,borderRadius:10,padding:"9px 10px",color:c.text1,fontSize:14,fontFamily:"inherit",boxSizing:"border-box"};

  return (
    <div data-testid="desk-mentor">
      <div style={{fontSize:12,color:c.text2,marginBottom:10}}>{tx.mentorSub}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(240px, 1fr))",gap:8,marginBottom:12}}>
        {QUESTIONS.map(function(k){
          var on = q == k;
          return <button key={k} type="button" aria-pressed={on} onClick={function(){ ask(k); }}
            style={{textAlign:"left",background:on ? c.blue : c.card,border:"1px solid "+(on ? c.blue : c.border),borderRadius:12,padding:"11px 12px",fontSize:13,fontWeight:700,color:on ? "#FFFFFF" : c.text1,cursor:"pointer",fontFamily:"inherit",lineHeight:1.35}}>{tx["q_" + k]}</button>;
        })}
      </div>

      {q == "rr" ? (
        <div data-testid="desk-rr-form" style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:12,marginBottom:12}}>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(110px, 1fr))",gap:8}}>
            {[["entry", tx.rrEntry], ["stop", tx.rrStop], ["target", tx.rrTarget], ["qty", tx.rrQty]].map(function(fd){
              return (
                <div key={fd[0]}>
                  <div style={{fontSize:11,fontWeight:800,color:c.text2,marginBottom:5}}>{fd[1]}</div>
                  <input style={inp} type="number" inputMode="decimal" value={rr[fd[0]]} onChange={function(e){ var n = Object.assign({}, rr); n[fd[0]] = e.target.value; setRr(n); }}/>
                </div>
              );
            })}
          </div>
          <button type="button" onClick={function(){ setRrRun(Object.assign({}, rr)); setAskedAt(Date.now()); }}
            style={{marginTop:10,background:c.blue,border:"none",borderRadius:10,padding:"10px 18px",color:"#FFFFFF",fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>{tx.rrCheck}</button>
        </div>
      ) : null}

      {ans ? (
        <div data-testid="desk-answer" style={{background:c.card,border:"1px solid "+c.border,borderLeft:"4px solid "+toneCol(c, waiting ? "na" : ans.tone),borderRadius:12,padding:"12px 14px"}}>
          <div style={{fontSize:15,fontWeight:900,color:toneCol(c, waiting ? "na" : ans.tone),lineHeight:1.35}}>{waiting ? tx.loading : ans.head}</div>
          {!waiting ? ans.lines.map(function(l, i){
            return (
              <div key={i} style={{display:"flex",gap:8,alignItems:"flex-start",marginTop:8}}>
                <span style={{width:7,height:7,borderRadius:4,background:toneCol(c, l.tone),marginTop:6,flexShrink:0}}/>
                <span style={{fontSize:13,color:c.text1,lineHeight:1.5}}>{l.t}</span>
              </div>
            );
          }) : null}
          <div style={{fontSize:10,color:c.text3,marginTop:10,lineHeight:1.5}}>
            {askedAt ? fmt(tx.checkedAt, { t:istTime(askedAt) }) : ""}
            {ans.src && ans.src.length ? " | " + tx.sources + ": " + ans.src.map(function(s){ return s == "srcScan" && scanDate ? tx[s] + " (" + fmt(tx.dataAsOf, { d:scanDate }) + ")" : tx[s]; }).join(", ") : ""}
            {q != "rr" && q != "journal" && !nseSessionOpen() ? <span style={{display:"block"}}>{tx.closed}</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
