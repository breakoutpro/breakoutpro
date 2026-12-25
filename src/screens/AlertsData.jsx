import { speak as engineSpeak } from "../alerts/voiceEngine.js";

// Default monitoring symbols when the user's watchlist is empty. Symbols only:
// every price shown for them comes from the live alert pipeline (useSmartAlerts).
var EQ=[
  {sym:"NIFTY 50",  sect:"Index"},
  {sym:"SENSEX",    sect:"Index"},
  {sym:"BANKNIFTY", sect:"Index"},
  {sym:"FINNIFTY",  sect:"Index"},
  {sym:"MIDCAP",    sect:"Index"},
  {sym:"INDIA VIX", sect:"VIX"},
  {sym:"RELIANCE",  sect:"Energy"},
  {sym:"TCS",       sect:"IT"},
  {sym:"HDFCBANK",  sect:"Banking"},
  {sym:"ICICIBANK", sect:"Banking"},
  {sym:"INFY",      sect:"IT"},
  {sym:"SBIN",      sect:"Banking"},
  {sym:"WIPRO",     sect:"IT"},
];

// Alert categories for the new Smart Alerts Hub
var ALERT_CATEGORIES=[
  {id:"price",    label:"Price Alerts",    icon:"&#128200;", types:[
    "Cross Above Price","Cross Below Price","% Move Alert",
    "Day High","Day Low","All Time High","All Time Low","52W High","52W Low",
  ]},
  {id:"candle",   label:"Candle Patterns", icon:"&#128197;", types:[
    "Doji","Hammer","Inverted Hammer","Shooting Star",
    "Bullish Engulfing","Bearish Engulfing","Morning Star","Evening Star",
    "Marubozu","Harami","Inside Bar","Outside Bar",
  ]},
  {id:"breakout", label:"Breakout Alerts", icon:"&#128293;", types:[
    "Resistance Breakout","Support Breakdown","Trendline Breakout",
    "Channel Breakout","Range Breakout","ATH Breakout","Gap Up","Gap Down",
  ]},
  {id:"technical",label:"Technical",       icon:"&#128202;", types:[
    "EMA Crossover","SMA Crossover","VWAP Cross",
    "RSI Overbought","RSI Oversold","MACD Bullish","MACD Bearish",
    "Supertrend Buy","Supertrend Sell","Bollinger Break","ADX Strong Trend",
  ]},
  {id:"volume",   label:"Volume Alerts",   icon:"&#9650;", types:[
    "Volume Spike","Delivery Spike","Unusual Volume","Price+Volume Breakout",
  ]},
  {id:"options",  label:"Options Alerts",  icon:"&#127919;", types:[
    "OI Spike","OI Change","PCR Change","Max Pain Shift",
    "IV Spike","Long Buildup","Short Buildup","Long Unwinding","Short Covering",
  ]},
  {id:"global",   label:"Global Alerts",   icon:"&#127757;", types:[
    "Dow Jones +/-1%","Nasdaq +/-1%","S&P500 Move",
    "Dollar Index Spike","Crude Oil Move","Gold Move","India VIX Spike",
  ]},
  {id:"news",     label:"News Alerts",     icon:"&#128240;", types:[
    "Breaking News","Earnings Results","Dividend","Bonus Issue",
    "Stock Split","Bulk Deals","Block Deals","Insider Trading","Management Commentary",
  ]},
  {id:"ai",       label:"AI Alerts",       icon:"&#129504;", types:[
    "AI Confidence >80%","Strong Trend","Sector Rotation",
    "Market Mood Change","Fear & Greed Extreme","Smart Money Flow",
  ]},
];

var TIMEFRAMES=[
  {id:"1m",label:"1 Min"},
  {id:"3m",label:"3 Min"},
  {id:"5m",label:"5 Min"},
  {id:"15m",label:"15 Min"},
  {id:"30m",label:"30 Min"},
  {id:"1h",label:"1 Hr"},
  {id:"1d",label:"Daily"},
  {id:"1w",label:"Weekly"},
];

var VOICE_MODES=[
  {id:"silent",  label:"Silent",       icon:"&#128263;"},
  {id:"bell",    label:"Bell Sound",   icon:"&#128276;"},
  {id:"female",  label:"Female Voice", icon:"&#128105;"},
  {id:"male",    label:"Male Voice",   icon:"&#128104;"},
  {id:"telugu",  label:"Telugu Voice", icon:"&#127470;&#127475;"},
  {id:"english", label:"English Voice",icon:"&#127468;&#127463;"},
];
// Dec 25 (his ask): English only, so no Telugu voice.
VOICE_MODES=VOICE_MODES.filter(function(v){ return v.id!="telugu"; });

function buildVoiceText(al,lang,timeframe){
  var sym=al.sym,type=al.type;
  var tf=timeframe||"5m";
  var tfLabel={"1m":"1-minute","3m":"3-minute","5m":"5-minute","15m":"15-minute","30m":"30-minute","1h":"hourly","1d":"daily","1w":"weekly"}[tf]||"5-minute";

  if(al.category=="candle"){
    return "Attention. "+sym+" formed a "+type+" pattern on the "+tfLabel+" chart.";
  }
  if(al.category=="breakout"){
    if(type=="Gap Up")return sym+" opened with a gap up today.";
    if(type=="Gap Down")return sym+" opened with a gap down today.";
    return sym+" "+type.toLowerCase()+" detected on the "+tfLabel+" chart.";
  }
  if(al.category=="volume"){
    return "Volume spike detected in "+sym+". Check the "+tfLabel+" chart.";
  }
  if(al.category=="price"){
    if(type.indexOf("All Time High")!=-1)return sym+" reached a new all-time high.";
    if(type.indexOf("52W High")!=-1)return sym+" hit a 52-week high.";
    if(type.indexOf("52W Low")!=-1)return sym+" hit a 52-week low.";
    return sym+" "+type.toLowerCase()+" alert triggered.";
  }
  if(al.category=="technical"){
    return sym+" "+type+" signal on the "+tfLabel+" chart.";
  }
  if(al.category=="options"){
    return "Options alert. "+sym+". "+type+" detected.";
  }
  if(al.category=="global"){
    return "Global markets alert. "+type+" detected.";
  }
  if(al.category=="news"){
    return "News alert for "+sym+". "+type+".";
  }
  if(al.category=="ai"){
    return "AI alert. "+sym+". "+type+".";
  }
  return "Attention. "+sym+". "+type+".";
}

function speakAlert(al,voiceMode,timeframe){
  if(!window.speechSynthesis||voiceMode=="silent"||voiceMode=="bell")return;
  var text=buildVoiceText(al,voiceMode=="telugu"?"telugu":"english",timeframe);
  // Best natural female voice for the language (src/alerts/voiceEngine.js), pitch 1.05, rate 0.95.
  engineSpeak(text, voiceMode=="telugu"?"te":"en");
}

function playSound(){
  try{
    var ctx=new(window.AudioContext||window.webkitAudioContext)();
    [880,1100,1320].forEach(function(f,i){
      var o=ctx.createOscillator(),g=ctx.createGain();
      o.connect(g);g.connect(ctx.destination);
      o.frequency.value=f;o.type="sine";
      g.gain.setValueAtTime(0,ctx.currentTime+i*0.12);
      g.gain.linearRampToValueAtTime(0.22,ctx.currentTime+i*0.12+0.05);
      g.gain.linearRampToValueAtTime(0,ctx.currentTime+i*0.12+0.2);
      o.start(ctx.currentTime+i*0.12);o.stop(ctx.currentTime+i*0.12+0.25);
    });
  }catch(e){}
}

function loadAlertSettings(){
  try{return JSON.parse(localStorage.getItem("bp_alert_settings")||"{}");}catch(e){return{};}
}

function saveAlertSettings(s){
  try{localStorage.setItem("bp_alert_settings",JSON.stringify(s));}catch(e){}
}

export { EQ, ALERT_CATEGORIES, TIMEFRAMES, VOICE_MODES, playSound, speakAlert, buildVoiceText, loadAlertSettings, saveAlertSettings };
