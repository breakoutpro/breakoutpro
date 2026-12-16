import { useState, useEffect } from "react";
import { nowT } from "../utils/helpers";
import { useQuotes } from "../market/useQuotes";

import { useTheme } from "../theme/ThemeProvider";
var DB = "#0A0E1A";
var CB = "#0F1629";
var BD = "#1E2D4A";
var G = "#00C853";
var G2 = "#00E676";
var R = "#EF4444";
var BLUE = "#3B82F6";
var T1 = "#FFFFFF";
var T2 = "#8899BB";

var STARTING_BALANCE = 100000;
var FREE_TRADES = 5;

// Instruments for virtual practice. Symbols and contract units only - no prices.
// A paper order is filled only at a real quote from the shared quote store
// (useQuotes -> /api/market?action=snapshot). Equity symbols have such a quote;
// futures, options, MCX and currency contracts have no connected live source,
// so their order button stays disabled with a note instead of using a made-up price.
var MARKETS = {
  equity: {
    label:"Equity", color:BLUE, icon:"EQ",
    stocks:[
      {sym:"RELIANCE",  lot:1,  type:"equity"},
      {sym:"TCS",       lot:1,  type:"equity"},
      {sym:"HDFCBANK",  lot:1,  type:"equity"},
      {sym:"ICICIBANK", lot:1,  type:"equity"},
      {sym:"INFY",      lot:1,  type:"equity"},
      {sym:"WIPRO",     lot:1,  type:"equity"},
      {sym:"SBIN",      lot:1,  type:"equity"},
      {sym:"TATAMOTORS",lot:1,  type:"equity"},
      {sym:"AXISBANK",  lot:1,  type:"equity"},
      {sym:"BAJFINANCE",lot:1,  type:"equity"},
      {sym:"MARUTI",    lot:1,  type:"equity"},
      {sym:"SUNPHARMA", lot:1,  type:"equity"},
      {sym:"LT",        lot:1,  type:"equity"},
      {sym:"ADANIENT",  lot:1,  type:"equity"},
      {sym:"ITC",       lot:1,  type:"equity"},
    ]
  },
  fno: {
    label:"F&O", color:BLUE, icon:"FO",
    stocks:[
      {sym:"NIFTY 50",    lot:50,  type:"futures"},
      {sym:"BANKNIFTY",   lot:15,  type:"futures"},
      {sym:"FINNIFTY",    lot:40,  type:"futures"},
      {sym:"MIDCPNIFTY",  lot:75,  type:"futures"},
      {sym:"RELIANCE FUT",lot:250, type:"futures"},
      {sym:"TCS FUT",     lot:150, type:"futures"},
    ]
  },
  commodity: {
    label:"Commodity", color:BLUE, icon:"CM",
    stocks:[
      {sym:"GOLD",       lot:1,   type:"commodity", unit:"10g",   exchange:"MCX"},
      {sym:"SILVER",     lot:1,   type:"commodity", unit:"kg",    exchange:"MCX"},
      {sym:"CRUDEOIL",   lot:100, type:"commodity", unit:"bbl",   exchange:"MCX"},
      {sym:"NATURALGAS", lot:1250,type:"commodity", unit:"mmbtu", exchange:"MCX"},
      {sym:"COPPER",     lot:2500,type:"commodity", unit:"kg",    exchange:"MCX"},
      {sym:"ZINC",       lot:5000,type:"commodity", unit:"kg",    exchange:"MCX"},
      {sym:"ALUMINIUM",  lot:5000,type:"commodity", unit:"kg",    exchange:"MCX"},
      {sym:"COTTON",     lot:4,   type:"commodity", unit:"bale",  exchange:"MCX"},
    ]
  },
  options: {
    label:"Options", color:"#EC4899", icon:"OP",
    stocks:[
      {sym:"NIFTY",    lot:50,  type:"options"},
      {sym:"BANKNIFTY",lot:15,  type:"options"},
      {sym:"FINNIFTY", lot:40,  type:"options"},
      {sym:"RELIANCE", lot:250, type:"options"},
      {sym:"TCS",      lot:150, type:"options"},
    ]
  },
  currency: {
    label:"Currency", color:BLUE, icon:"FX",
    stocks:[
      {sym:"USDINR",  lot:1000, type:"currency", pair:"USD/INR"},
      {sym:"EURINR",  lot:1000, type:"currency", pair:"EUR/INR"},
      {sym:"GBPINR",  lot:1000, type:"currency", pair:"GBP/INR"},
      {sym:"JPYINR",  lot:100000,type:"currency",pair:"JPY/INR"},
      {sym:"AUDINR",  lot:1000, type:"currency", pair:"AUD/INR"},
      {sym:"EURUSD",  lot:1000, type:"currency", pair:"EUR/USD"},
    ]
  },
};

function loadPT() {
  try {
    var d = JSON.parse(localStorage.getItem("bp_pt2")||"{}");
    return {
      balance: d.balance||STARTING_BALANCE,
      positions: d.positions||[],
      history: d.history||[],
      tradesUsed: d.tradesUsed||0,
      lastDate: d.lastDate||"",
      totalPnl: d.totalPnl||0,
      wins: d.wins||0,
      losses: d.losses||0,
    };
  } catch(e) {
    return {balance:STARTING_BALANCE,positions:[],history:[],tradesUsed:0,lastDate:"",totalPnl:0,wins:0,losses:0};
  }
}

function savePT(d) { try{localStorage.setItem("bp_pt2",JSON.stringify(d));}catch(e){} }

// Which markets have a live quote source (see note above MARKETS).
var LIVE_MARKETS = { equity:true };
var EQ_SYMS = MARKETS.equity.stocks.map(function(s){ return s.sym; });
function tradable(q){ return !!(q && typeof q.price=="number" && q.price>0 && q.status!="STALE" && q.status!="UNAVAILABLE"); }

function fmt(n) {
  if(Math.abs(n)>=100000) return (n/100000).toFixed(2)+"L";
  if(Math.abs(n)>=1000) return (n/1000).toFixed(1)+"K";
  return parseFloat(n).toFixed(2);
}

function today() { return new Date().toDateString(); }


export default function PaperTrading(props) {
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  BD=theme.c.border; CB=theme.c.card; DB=theme.c.bg; G2=theme.c.up; R=theme.c.down; T2=theme.c.text2;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BLUE = theme.c.blue, G = theme.c.up; T1=theme.c.text1;   // G = BUY / win: market meaning

  var isPrem = props.isPrem||false;
  var [data, setData] = useState(loadPT);
  var [mkt, setMkt] = useState("equity");
  var [tab, setTab] = useState("trade");
  var [selSym, setSelSym] = useState("RELIANCE");
  var [side, setSide] = useState("BUY");
  var [qty, setQty] = useState("1");
  var [orderType, setOrderType] = useState("MARKET");
  var [limitPx, setLimitPx] = useState("");
  var [sl, setSl] = useState("");
  var [tgt, setTgt] = useState("");
  var [msg, setMsg] = useState(null);
  // Live quotes for every equity symbol (list + any open equity position).
  var posSyms = data.positions.filter(function(p){ return LIVE_MARKETS[p.market]; }).map(function(p){ return p.sym; });
  var quoteSyms = EQ_SYMS.concat(posSyms.filter(function(x){ return EQ_SYMS.indexOf(x)<0; }));
  var qs = useQuotes(quoteSyms).quotes;
  function quoteOf(sym, market){ return LIVE_MARKETS[market] ? (qs[sym] || null) : null; }
  function livePx(sym, market){ var q = quoteOf(sym, market); return tradable(q) ? q.price : null; }

  useEffect(function(){
    if(data.lastDate!=today()){
      var nd=Object.assign({},data,{tradesUsed:0,lastDate:today()});
      setData(nd);savePT(nd);
    }
  },[]);

  var allStocks = MARKETS[mkt].stocks;
  var selStock = allStocks.find(function(s){return s.sym==selSym;})||allStocks[0];
  var selQuote = quoteOf(selStock.sym, mkt);
  var ltp = livePx(selStock.sym, mkt);   // null when there is no usable live quote
  var hasPx = ltp!=null;
  var tradesLeft = Math.max(0, FREE_TRADES - data.tradesUsed);
  var canTrade = isPrem||tradesLeft>0;

  var positions = data.positions.map(function(p){
    var pl=livePx(p.sym, p.market);
    var pnl=pl!=null?(pl-p.entry)*p.qty*(p.side=="BUY"?1:-1):0;
    return Object.assign({},p,{ltp:pl,pnl:pnl,pnlPct:pl!=null?((pnl/(p.entry*p.qty))*100).toFixed(2):"--"});
  });

  var openPnl=positions.reduce(function(s,p){return s+p.pnl;},0);
  var netBal=data.balance+openPnl;
  var winRate=(data.wins+data.losses)>0?Math.round(data.wins/(data.wins+data.losses)*100):0;

  function placeOrder(){
    if(!canTrade){showMsg("error","Daily limit! Upgrade PRO for unlimited trades.");return;}
    if(!hasPx){showMsg("error","No live price for "+selStock.sym+" right now.");return;}
    var q=parseFloat(qty);
    if(!q||q<=0){showMsg("error","Invalid quantity");return;}
    var px=orderType=="LIMIT"?parseFloat(limitPx):ltp;
    if(!px||px<=0){showMsg("error","Enter valid price");return;}
    var cost=px*q;
    if(side=="BUY"&&cost>data.balance){showMsg("error","Insufficient balance! Need Rs"+fmt(cost));return;}
    var pos={id:Date.now(),sym:selStock.sym,market:mkt,side:side,qty:q,entry:px,
      sl:sl?parseFloat(sl):null,tgt:tgt?parseFloat(tgt):null,
      time:nowT(),
      date:new Date().toLocaleDateString("en-IN"),type:selStock.type};
    var nb=side=="BUY"?data.balance-cost:data.balance;
    var nd=Object.assign({},data,{balance:nb,positions:data.positions.concat([pos]),tradesUsed:data.tradesUsed+1,lastDate:today()});
    setData(nd);savePT(nd);
    showMsg("success",side+" "+q+" "+selStock.sym+" @ Rs"+px.toFixed(2)+" placed!");
    setSl("");setTgt("");setLimitPx("");
  }

  function closePos(posId){
    var cur=data.positions.find(function(p){return p.id==posId;});
    if(!cur) return;
    var ep=livePx(cur.sym, cur.market);
    if(ep==null){showMsg("error","No live price for "+cur.sym+" right now - cannot square off.");return;}
    setData(function(prev){
      var pos=prev.positions.find(function(p){return p.id==posId;});
      if(!pos) return prev;
      var pnl=(ep-pos.entry)*pos.qty*(pos.side=="BUY"?1:-1);
      var won=pnl>=0;
      var nb=prev.balance+(pos.side=="BUY"?pos.qty*ep:pos.qty*(2*pos.entry-ep));
      var hist={id:posId,sym:pos.sym,market:pos.market,side:pos.side,qty:pos.qty,entry:pos.entry,exit:ep,pnl:pnl,date:pos.date};
      var nd=Object.assign({},prev,{balance:nb,positions:prev.positions.filter(function(p){return p.id!=posId;}),history:[hist].concat(prev.history).slice(0,100),totalPnl:prev.totalPnl+pnl,wins:prev.wins+(won?1:0),losses:prev.losses+(won?0:1)});
      savePT(nd);return nd;
    });
    showMsg("info","Position closed!");
  }

  function showMsg(type,text){setMsg({type:type,text:text});setTimeout(function(){setMsg(null);},3000);}
  function reset(){var f={balance:STARTING_BALANCE,positions:[],history:[],tradesUsed:0,lastDate:today(),totalPnl:0,wins:0,losses:0};setData(f);savePT(f);showMsg("info","Account reset to Rs 1 Lakh!");}

  var msgColor=msg?{success:G2,error:R,info:BLUE,warning:BLUE}[msg.type]||G2:G2;
  var inp={background:"rgba(255,255,255,0.05)",border:"1px solid "+BD,borderRadius:10,padding:"12px 12px",color:T1,fontSize:12,fontFamily:"inherit",outline:"none",width:"100%",boxSizing:"border-box"};

  return (
    <div style={{background:DB,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:80}}>

      {/* Header */}
      <div style={{background:CB,padding:"12px 16px",borderBottom:"1px solid "+BD}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12}}>
          <div>
            <div style={{fontSize:18,fontWeight:900,color:T1}}>Paper <span style={{color:BLUE}}>Trading</span></div>
            <div style={{fontSize:12,color:theme.c.warn,fontWeight:600}}>Virtual Money Only &#8226; Educational Practice</div>
          </div>
          <div style={{textAlign:"right"}}>
            <div style={{fontSize:12,color:T2}}>Portfolio Value</div>
            <div style={{fontSize:18,fontWeight:900,color:netBal>=STARTING_BALANCE?G2:R}}>Rs{fmt(netBal)}</div>
            <div style={{fontSize:12,color:openPnl>=0?G2:R}}>{openPnl>=0?"+":""}Rs{fmt(openPnl)} Open P&L</div>
          </div>
        </div>

        {/* Stats row */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:4,marginBottom:12}}>
          {[
            ["Balance","Rs"+fmt(data.balance),T1],
            ["Free",isPrem?"Unlimited":(tradesLeft+"/"+FREE_TRADES),canTrade?T1:T2],
            ["Win%",winRate+"%",winRate>=50?G2:R],
            ["Trades",data.wins+data.losses,BLUE],
            ["Total P&L",(data.totalPnl>=0?"+":"")+fmt(data.totalPnl),data.totalPnl>=0?G2:R],
          ].map(function(r){
            return <div key={r[0]} style={{background:"rgba(255,255,255,0.04)",borderRadius:8,padding:"8px 4px",textAlign:"center"}}><div style={{fontSize:12,color:T2}}>{r[0]}</div><div style={{fontSize:12,fontWeight:700,color:r[2]}}>{r[1]}</div></div>;
          })}
        </div>

        {/* Main tabs */}
        <div style={{display:"flex",gap:4,marginBottom:8}}>
          {[["trade","Trade"],["positions","Positions("+positions.length+")"],["history","History"]].map(function(t){
            var act=tab==t[0];
            return <button key={t[0]} onClick={function(){setTab(t[0]);}} style={{flex:1,background:act?BLUE:"rgba(255,255,255,0.05)",border:"1px solid "+(act?BLUE:BD),borderRadius:20,padding:"4px",color:act?"#fff":T2,fontSize:12,fontWeight:act?700:400,cursor:"pointer",fontFamily:"inherit"}}>{t[1]}</button>;
          })}
        </div>

        {/* Market tabs */}
        {tab=="trade"?(
          <div style={{display:"flex",gap:4}}>
            {Object.keys(MARKETS).map(function(mk){
              var m=MARKETS[mk];
              var act=mkt==mk;
              return <button key={mk} onClick={function(){setMkt(mk);setSelSym(MARKETS[mk].stocks[0].sym);}} style={{flex:1,background:act?m.color+"22":"rgba(255,255,255,0.04)",border:"1px solid "+(act?m.color:BD),borderRadius:8,padding:"4px",color:act?m.color:T2,fontSize:12,fontWeight:act?700:400,cursor:"pointer",fontFamily:"inherit"}}><div style={{fontSize:12,fontWeight:700}}>{m.icon}</div><div style={{fontSize:12}}>{m.label}</div></button>;
            })}
          </div>
        ):null}
      </div>

      {/* Message */}
      {msg?(
        <div style={{background:msgColor+"18",border:"1px solid "+msgColor+"44",borderRadius:10,margin:"8px 16px 0",padding:"12px 16px"}}>
          <div style={{fontSize:12,fontWeight:700,color:msgColor}}>{msg.text}</div>
        </div>
      ):null}

      {/* TRADE TAB */}
      {tab=="trade"?(
        <div style={{padding:"12px 16px 0"}}>

          {/* Free limit warning */}
          {!canTrade&&!isPrem?(
            <div style={{background:"rgba(37,99,235,0.1)",border:"1px solid rgba(37,99,235,0.3)",borderRadius:14,padding:16,marginBottom:12,textAlign:"center"}}>
              <div style={{fontSize:14,fontWeight:800,color:BLUE,marginBottom:4}}>Daily Limit Reached!</div>
              <div style={{fontSize:12,color:T2,marginBottom:12}}>Free: {FREE_TRADES} trades/day. PRO = Unlimited.</div>
              <button onClick={function(){props.setTab&&props.setTab("sub");}} style={{background:BLUE,border:"none",borderRadius:12,padding:"12px 24px",color:"#fff",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Upgrade PRO</button>
            </div>
          ):null}

          {/* Stock selector */}
          <div style={{background:CB,border:"1px solid "+BD,borderRadius:16,padding:12,marginBottom:12}}>
            <div style={{fontSize:12,fontWeight:700,color:MARKETS[mkt].color,marginBottom:8}}>{MARKETS[mkt].label} &#8226; Select Instrument</div>
            <div style={{display:"flex",gap:4,overflowX:"auto",paddingBottom:4}}>
              {allStocks.map(function(s){
                var act=selSym==s.sym;
                var lp=livePx(s.sym, mkt);
                return (
                  <button key={s.sym} onClick={function(){setSelSym(s.sym);}} style={{background:act?MARKETS[mkt].color+"22":"rgba(255,255,255,0.04)",border:"1px solid "+(act?MARKETS[mkt].color:BD),borderRadius:8,padding:"8px 8px",flexShrink:0,cursor:"pointer",fontFamily:"inherit",textAlign:"center",minWidth:70}}>
                    <div style={{fontSize:12,fontWeight:700,color:act?MARKETS[mkt].color:T1}}>{s.sym}</div>
                    <div style={{fontFamily:"monospace",fontSize:12,color:act?MARKETS[mkt].color:T2}}>{lp!=null?"Rs"+(lp>=1000?(lp/1000).toFixed(1)+"K":lp.toFixed(2)):"--"}</div>
                    {s.lot>1?<div style={{fontSize:12,color:T2}}>Lot:{s.lot}</div>:null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* LTP Card */}
          <div style={{background:CB,border:"1px solid rgba(0,200,83,0.2)",borderRadius:16,padding:"12px 16px",marginBottom:12,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div>
              {hasPx?<div style={{fontSize:22,fontWeight:900,fontFamily:"monospace",color:T1}}>Rs{ltp.toLocaleString("en-IN",{minimumFractionDigits:2})}</div>:<div style={{fontSize:14,fontWeight:700,color:T2}}>Live price unavailable</div>}
              <div style={{fontSize:12,color:T2,marginTop:4}}>{selStock.sym} &#8226; {hasPx?(selQuote.status=="LIVE"?"Live price":"Last price ("+selQuote.status+")"):(LIVE_MARKETS[mkt]?"Waiting for a live quote":"No live source for this segment")}</div>
            </div>
            <div style={{textAlign:"right"}}>
              {selStock.lot>1?<div style={{fontSize:12,color:BLUE,fontWeight:600}}>Lot: {selStock.lot}</div>:null}
              {selStock.exchange?<div style={{fontSize:12,color:BLUE}}>{selStock.exchange}</div>:null}
              {selStock.pair?<div style={{fontSize:12,color:BLUE}}>{selStock.pair}</div>:null}
            </div>
          </div>

          {/* BUY / SELL */}
          <div style={{display:mkt=="options"?"none":"flex",gap:8,marginBottom:12}}>
            {["BUY","SELL"].map(function(s){
              var act=side==s; var col=s=="BUY"?G:R;
              return <button key={s} onClick={function(){setSide(s);}} style={{flex:1,background:act?col+"22":"rgba(255,255,255,0.04)",border:"2px solid "+(act?col:BD),borderRadius:12,padding:"12px",color:act?col:T2,fontSize:14,fontWeight:900,cursor:"pointer",fontFamily:"inherit"}}>{s}</button>;
            })}
          </div>

          {/* Order type */}
          <div style={{display:"flex",gap:8,marginBottom:12}}>
            {["MARKET","LIMIT","SL-M","SL-L"].map(function(ot){
              var act=orderType==ot;
              return <button key={ot} onClick={function(){setOrderType(ot);}} style={{flex:1,background:act?"rgba(30,144,255,0.15)":"rgba(255,255,255,0.04)",border:"1px solid "+(act?BLUE:BD),borderRadius:8,padding:"4px 4px",color:act?BLUE:T2,fontSize:12,fontWeight:act?700:400,cursor:"pointer",fontFamily:"inherit"}}>{ot}</button>;
            })}
          </div>

          {orderType=="LIMIT"||orderType=="SL-L"?(
            <div style={{marginBottom:8}}>
              <div style={{fontSize:12,color:T2,marginBottom:4}}>Limit Price</div>
              <input style={inp} type="number" placeholder={hasPx?"LTP: "+ltp.toFixed(2):"Limit price"} value={limitPx} onChange={function(e){setLimitPx(e.target.value);}}/>
            </div>
          ):null}

          {/* Quantity */}
          <div style={{marginBottom:8}}>
            <div style={{fontSize:12,color:T2,marginBottom:4}}>Quantity {selStock.lot>1?"(1 lot = "+selStock.lot+" units)":""}</div>
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <button onClick={function(){setQty(function(q){return String(Math.max(1,parseInt(q||1)-1));});}} style={{background:CB,border:"1px solid "+BD,borderRadius:12,width:36,height:36,color:T1,fontSize:18,cursor:"pointer",fontFamily:"inherit",flexShrink:0}}>-</button>
              <input style={Object.assign({},inp,{textAlign:"center"})} type="number" value={qty} onChange={function(e){setQty(e.target.value);}}/>
              <button onClick={function(){setQty(function(q){return String(parseInt(q||0)+1);});}} style={{background:CB,border:"1px solid "+BD,borderRadius:12,width:36,height:36,color:T1,fontSize:18,cursor:"pointer",fontFamily:"inherit",flexShrink:0}}>+</button>
            </div>
          </div>

          {/* SL & Target */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
            <div>
              <div style={{fontSize:12,color:R,marginBottom:4}}>Stop Loss</div>
              <input style={inp} type="number" placeholder="SL price" value={sl} onChange={function(e){setSl(e.target.value);}}/>
            </div>
            <div>
              <div style={{fontSize:12,color:T2,marginBottom:4}}>Target</div>
              <input style={inp} type="number" placeholder="Target price" value={tgt} onChange={function(e){setTgt(e.target.value);}}/>
            </div>
          </div>

          {/* Order value */}
          <div style={{background:side=="BUY"?"rgba(0,200,83,0.06)":"rgba(239,68,68,0.06)",border:"1px solid "+(side=="BUY"?"rgba(0,200,83,0.15)":"rgba(239,68,68,0.15)"),borderRadius:10,padding:"12px 16px",marginBottom:12,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div style={{fontSize:12,color:T2}}>Order Value</div>
            <div style={{fontSize:14,fontWeight:700,color:side=="BUY"?G2:R}}>{hasPx?"Rs"+fmt(ltp*(parseFloat(qty)||1)):"--"}</div>
          </div>

          <button onClick={placeOrder} disabled={!canTrade||!hasPx} style={{width:"100%",background:canTrade&&hasPx?(side=="BUY"?G:R):"rgba(255,255,255,0.1)",border:"none",borderRadius:14,padding:"16px",color:canTrade&&hasPx?"#fff":T2,fontSize:14,fontWeight:900,cursor:canTrade&&hasPx?"pointer":"default",fontFamily:"inherit",marginBottom:hasPx?12:4}}>
            {!canTrade?"Upgrade for Unlimited Trades":(hasPx?side+" "+selStock.sym:"Order disabled - no live price")}
          </button>
          {!hasPx?<div style={{fontSize:12,color:T2,marginBottom:12,textAlign:"center"}}>{LIVE_MARKETS[mkt]?"Paper orders fill only at a live quote. Try again when the quote loads.":"Live quotes for this segment are not connected yet, so paper orders are off here."}</div>:null}

          <div style={{background:"rgba(249,115,22,0.06)",border:"1px solid rgba(249,115,22,0.15)",borderRadius:10,padding:12}}>
            <div style={{fontSize:12,color:theme.c.warn,lineHeight:1.7}}>DISCLAIMER: This is a paper trading simulator for educational practice only. All money is virtual. No real money is involved. This is NOT investment advice. Not SEBI registered. Past simulated performance does not guarantee real market results. Always consult a SEBI registered advisor before real trading.</div>
          </div>
        </div>
      ):null}

      {/* POSITIONS */}
      {tab=="positions"?(
        <div style={{padding:"12px 16px 0"}}>
          {positions.length==0?(
            <div style={{textAlign:"center",padding:"40px 0"}}>
              <div style={{fontSize:14,fontWeight:700,color:T1,marginBottom:4}}>No Open Positions</div>
              <div style={{fontSize:12,color:T2}}>Go to Trade tab to place orders</div>
            </div>
          ):positions.map(function(p){
            var mktColor=MARKETS[p.market]?MARKETS[p.market].color:BLUE;
            return (
              <div key={p.id} style={{background:CB,border:"1px solid "+(p.pnl>=0?"rgba(0,200,83,0.25)":"rgba(239,68,68,0.25)"),borderRadius:16,padding:16,marginBottom:12}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                  <div>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                      <span style={{background:mktColor+"22",color:mktColor,borderRadius:4,padding:"4px 4px",fontSize:12,fontWeight:700}}>{MARKETS[p.market]?MARKETS[p.market].icon:p.market}</span>
                      <span style={{background:p.side=="BUY"?"rgba(0,200,83,0.15)":"rgba(239,68,68,0.15)",color:p.side=="BUY"?G2:R,borderRadius:4,padding:"4px 8px",fontSize:12,fontWeight:700}}>{p.side}</span>
                      <span style={{fontSize:14,fontWeight:800,color:T1}}>{p.sym}</span>
                    </div>
                    <div style={{fontSize:12,color:T2}}>Qty: {p.qty} | Entry: Rs{p.entry.toFixed(2)} | LTP: {p.ltp!=null?"Rs"+p.ltp.toFixed(2):"unavailable"}</div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:16,fontWeight:900,color:p.ltp==null?T2:(p.pnl>=0?G2:R)}}>{p.ltp==null?"--":(p.pnl>=0?"+":"")+"Rs"+fmt(p.pnl)}</div>
                    <div style={{fontSize:12,color:p.ltp==null?T2:(p.pnl>=0?G2:R)}}>{p.ltp==null?"":p.pnlPct+"%"}</div>
                  </div>
                </div>
                {(p.sl||p.tgt)?(
                  <div style={{display:"flex",gap:8,marginBottom:8}}>
                    {p.sl?<div style={{flex:1,background:"rgba(239,68,68,0.08)",border:"1px solid rgba(239,68,68,0.2)",borderRadius:6,padding:"4px 8px",textAlign:"center"}}><div style={{fontSize:12,color:R}}>Stop Loss</div><div style={{fontSize:12,fontWeight:700,color:R}}>Rs{p.sl.toFixed(2)}</div></div>:null}
                    {p.tgt?<div style={{flex:1,background:"rgba(0,200,83,0.08)",border:"1px solid rgba(0,200,83,0.2)",borderRadius:6,padding:"4px 8px",textAlign:"center"}}><div style={{fontSize:12,color:G2}}>Target</div><div style={{fontSize:12,fontWeight:700,color:G2}}>Rs{p.tgt.toFixed(2)}</div></div>:null}
                  </div>
                ):null}
                <button onClick={function(){closePos(p.id);}} style={{width:"100%",background:"rgba(239,68,68,0.1)",border:"1px solid rgba(239,68,68,0.3)",borderRadius:10,padding:"8px",color:R,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Square Off</button>
              </div>
            );
          })}
        </div>
      ):null}

      {/* HISTORY */}
      {tab=="history"?(
        <div style={{padding:"12px 16px 0"}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:12}}>
            {[["Total P&L",(data.totalPnl>=0?"+Rs":"-Rs")+fmt(Math.abs(data.totalPnl)),data.totalPnl>=0?G2:R],["Win Rate",winRate+"%",winRate>=50?G2:R],["Total Trades",data.wins+data.losses,BLUE]].map(function(r){
              return <div key={r[0]} style={{background:CB,border:"1px solid "+BD,borderRadius:16,padding:12,textAlign:"center"}}><div style={{fontSize:12,color:T2,marginBottom:4}}>{r[0]}</div><div style={{fontSize:14,fontWeight:800,color:r[2]}}>{r[1]}</div></div>;
            })}
          </div>
          <button onClick={function(){props.setTab&&props.setTab("journal");}} style={{width:"100%",background:CB,border:"1px solid "+BD,borderRadius:12,padding:"12px 24px",color:T1,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit",display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginBottom:12}}>&#128214; View Full Trading Journal</button>
          {data.history.length==0?(
            <div style={{textAlign:"center",padding:"40px 0",color:T2}}><div style={{fontSize:14,fontWeight:700,marginBottom:4}}>No Trade History</div><div style={{fontSize:12}}>Place and close trades to see history</div></div>
          ):data.history.map(function(h){
            var won=h.pnl>=0;
            var mktColor=MARKETS[h.market]?MARKETS[h.market].color:BLUE;
            return (
              <div key={h.id} style={{background:CB,border:"1px solid "+BD,borderRadius:16,padding:"12px 16px",marginBottom:8,borderLeft:"3px solid "+(won?G:R)}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <span style={{background:mktColor+"22",color:mktColor,borderRadius:4,padding:"4px 4px",fontSize:12,fontWeight:700}}>{MARKETS[h.market]?MARKETS[h.market].icon:h.market}</span>
                    <span style={{background:h.side=="BUY"?"rgba(0,200,83,0.15)":"rgba(239,68,68,0.15)",color:h.side=="BUY"?G2:R,borderRadius:4,padding:"4px 8px",fontSize:12,fontWeight:700}}>{h.side}</span>
                    <span style={{fontSize:12,fontWeight:700,color:T1}}>{h.sym}</span>
                  </div>
                  <span style={{fontSize:14,fontWeight:800,color:won?G2:R}}>{won?"+Rs":"-Rs"}{fmt(Math.abs(h.pnl))}</span>
                </div>
                <div style={{display:"flex",gap:8,fontSize:12,color:T2}}>
                  <span>In: Rs{h.entry}</span><span>Out: Rs{h.exit}</span><span>Qty: {h.qty}</span><span>{h.date}</span>
                </div>
              </div>
            );
          })}
          <button onClick={reset} style={{width:"100%",background:"rgba(255,255,255,0.04)",border:"1px solid "+BD,borderRadius:10,padding:12,color:T2,fontSize:12,cursor:"pointer",fontFamily:"inherit",marginTop:12}}>Reset Account (Rs 1 Lakh)</button>
        </div>
      ):null}

    </div>
  );
}
