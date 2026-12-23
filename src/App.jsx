import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { G, DISCLAIMER } from "./utils/helpers";
import { useLiveNews } from "./hooks/useLiveNews";
import { MarketDataProvider, useMarketData } from "./state/MarketDataContext.jsx";
import { useResponsive } from "./hooks/useResponsive";
import { useWatchlist } from "./hooks/useWatchlist";
import { useMarketBackgroundRun } from "./hooks/useMarketBackgroundRun";
import { useStockSearch, findInstrument } from "./market/instruments";
import MarketStatusDot from "./components/MarketStatusDot";
import { ThemeProvider, useTheme } from "./theme/ThemeProvider";
import BrandLogo from "./components/BrandLogo";
import DisclaimerTicker from "./components/DisclaimerTicker";
// SAFETY PATCH: useWatchlistAlerts import removed - fabricated candle-based
// pattern detection was firing real OS notifications on simulated data.
// See audit findings. PatternAlertBanner import removed with it (no other
// consumer, would otherwise reference an undefined data source).
// BUILD FIX: ExpiryAlertPopup import removed - "./components/ExpiryAlertPopup"
// does not resolve on the deploying branch (Vercel build error). Component
// had zero other consumers (confirmed), safe to remove.
import TopBar from "./components/TopBar";
import MainNav from "./components/MainNav";
import { MicNavButton } from "./voice/CopilotParts";
import { FirstRunTutorial, OfflineBanner, AlertHistory as AlertHistoryScreen } from "./components/LaunchKit";
import AlertBanner from "./components/AlertBanner";
import { ToolsScreen, ChallengesScreen, SubScreen } from "./screens/InlineScreens";
var TradingJournalHome = lazy(function(){ return import("./screens/TradingJournalHome"); });
import SplashScreen from "./screens/SplashScreen";
import LoginScreen from "./screens/LoginScreen";
import AuthButton from "./components/AuthButton";
import { needsLogin, loginReasonFor, showMainNav } from "./state/authGate";
import FullScreenBar from "./components/FullScreenBar";

// Dec 23 (his ask): full-screen sub-views. On phone AND laptop these hide the logo bar, the
// ticker bar and the main tabs; only a slim 44px sticky bar (Back + title) stays on top.
// Screens marked "own" draw that bar themselves (they add their own controls to it).
export var FULL_SCREEN = {
  rangeintel:{ own:true },
  scalper:{ own:true },
  // Options: the hub is a main tab (keeps the tabs); each Options tool opened from it is full screen.
  optionsintelpro:{ own:true, onlyWhen:"optsTool" },
  optsellhub:{ own:true },
  share:{ own:true },
  oi:{ title:"Option Chain (OI)" },
  mtfcandles:{ title:"Multi-TF Candle Station" }
};

// Strict login guard (state/authGate.js): before login only the public
// landing page (Home) opens; every other screen asks the visitor to log in.
// These screens keep their own line on the login modal; the rest show
// "Login to open your Pro workspace".
var LOGIN_TABS = {
  smartwatch:"Login to use the Smart Watchlist Bot",
  alerts:"Login to set your custom voice alerts",
  alertcenterpro:"Login to set your custom voice alerts",
  sub:"Login to get Breakout Pro subscription",
  profile:"Login to see your profile",
  referral:"Login to see your referrals",
  settings:"Login to open your settings"
};

// Direct imports for core screens (faster - no lazy delay)
import HomeScreen   from "./screens/Home";
import MarketsScreen from "./screens/Markets";
import ScannerScreen from "./screens/Scanner";
var ScanScreen = lazy(function(){ return import("./screens/ScanScreen"); });
var StockRange = lazy(function(){ return import("./screens/StockRange"); });
var MarketHeatmapLive = lazy(function(){ return import("./screens/MarketHeatmapLive"); });
var SmartWatchlist = lazy(function(){ return import("./screens/SmartWatchlist"); });
import AIScreen     from "./screens/AI";
import LearnScreen  from "./screens/Learn";
import NewsScreen   from "./screens/News";
import ErrorBoundary from "./components/ErrorBoundary";
var OIChain = lazy(function(){ return import("./screens/OIChain"); });
var PriceActionZones = lazy(function(){ return import("./screens/PriceActionZones"); });
var MultiTfStation = lazy(function(){ return import("./screens/home/RangeIntelligence"); });
var MarketMood = lazy(function(){ return import("./screens/MarketMood"); });
var BreakoutScanner = lazy(function(){ return import("./screens/BreakoutScanner"); });
var AlertsScreen = lazy(function(){ return import("./screens/Alerts"); });
var ExpiryAlerts = lazy(function(){ return import("./screens/ExpiryAlerts"); });
var SettingsScreen = lazy(function(){ return import("./screens/Settings"); });
var AIBriefing = lazy(function(){ return import("./screens/AIBriefing"); });
var AdminShare = lazy(function(){ return import("./screens/AdminShare"); });
var DailyBannerScreen = lazy(function(){ return import("./screens/DailyBannerScreen"); });
var SwingScreen = lazy(function(){ return import("./screens/SwingScreen"); });
var MomentumScreen = lazy(function(){ return import("./screens/MomentumScreen"); });
var SocialStudio = lazy(function(){ return import("./screens/SocialStudio"); });
var MorningPulse = lazy(function(){ return import("./screens/MorningPulse"); });
var WatchlistScreen = lazy(function(){ return import("./screens/Watchlist"); });
var ChartPatterns = lazy(function(){ return import("./screens/ChartPatterns"); });
var PaperTrading = lazy(function(){ return import("./screens/PaperTrading"); });

// Lazy load for heavy/less-used screens
var CandleScreen   = lazy(function(){ return import("./screens/CandleScreen"); });
var ChartEngine    = lazy(function(){ return import("./screens/Chart"); });
var CandleDetector = lazy(function(){ return import("./screens/CandleDetector"); });
var MarketAnalysis = lazy(function(){ return import("./screens/MarketAnalysis"); });
var ScalperMode    = lazy(function(){ return import("./screens/ScalperMode"); });
var QuizScreen     = lazy(function(){ return import("./screens/QuizScreen"); });
var CommodityScreen = lazy(function(){ return import("./screens/CommodityHome"); });
var PortfolioAnalyticsHome = lazy(function(){ return import("./screens/PortfolioAnalyticsHome"); });
var VoiceAssistant  = lazy(function(){ return import("./screens/VoiceAssistant"); });
var Backtesting     = lazy(function(){ return import("./screens/Backtesting"); });
var StrategyBuilderHome = lazy(function(){ return import("./screens/StrategyBuilderHome"); });
var Profile         = lazy(function(){ return import("./screens/Profile"); });
var ReferralSystem  = lazy(function(){ return import("./screens/ReferralSystem"); });
var DataHub         = lazy(function(){ return import("./screens/DataHub"); });
var MarketCloseSummary = lazy(function(){ return import("./screens/MarketCloseSummary"); });
var IPOCenterPro = lazy(function(){ return import("./screens/IPOCenterPro"); });
var SearchScreen    = lazy(function(){ return import("./screens/SearchScreen"); });
var SignalsPage     = lazy(function(){ return import("./screens/SignalsPage"); });
var OptSellAcademy  = lazy(function(){ return import("./screens/OptSellAcademy"); });
var OptSellHub      = lazy(function(){ return import("./screens/OptSellHub"); });
var Guardian        = lazy(function(){ return import("./screens/Guardian"); });
var NewsStudio       = lazy(function(){ return import("./screens/NewsStudio"); });
var AcademyHome      = lazy(function(){ return import("./screens/AcademyHome"); });
var AIMentor         = lazy(function(){ return import("./screens/AIMentor"); });
var ProTraderDesk    = lazy(function(){ return import("./screens/ProTraderDesk"); });
var OptionsIntelPro  = lazy(function(){ return import("./screens/OptionsIntelPro"); });
var StockResearchPro = lazy(function(){ return import("./screens/StockResearchPro"); });
var MarketReplaySimulator = lazy(function(){ return import("./screens/MarketReplaySimulator"); });
var EconomicCalendarPro = lazy(function(){ return import("./screens/EconomicCalendarPro"); });
var FiiDiiScreen = lazy(function(){ return import("./screens/FiiDiiScreen"); });
var SectorView = lazy(function(){ return import("./screens/sector/SectorView"); });
var MarketHeatmapPro = lazy(function(){ return import("./screens/MarketHeatmapPro"); });
var DividendTrackerPro = lazy(function(){ return import("./screens/DividendTrackerPro"); });
var GlobalMarketsPro = lazy(function(){ return import("./screens/GlobalMarketsPro"); });
var AlertCenterPro = lazy(function(){ return import("./screens/AlertCenterPro"); });

function Loader() {
  return (
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:200,color:G,fontSize:14,fontWeight:700}}>
      Loading...
    </div>
  );
}

function MoreScreen(props) {
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system

  var BG = theme.c.bg;
  var CARD = theme.c.card;
  var CARD2 = theme.c.card2;
  var BORDER = theme.c.border;
  var BORDER2 = theme.c.border2;
  var T1 = theme.c.text1;
  var T2 = theme.c.text2;
  var T3 = theme.c.text3;
  var BLUE = theme.c.blue;

  var ICONS = {
    portfolio:  "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M3 3h18v18H3z'/><path d='M3 9h18'/><path d='M9 21V9'/></svg>",
    strategy:   "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><circle cx='6' cy='6' r='3'/><circle cx='6' cy='18' r='3'/><path d='M20 4L8.12 15.88'/><path d='M14.47 14.48L20 20'/><path d='M8.12 8.12L12 12'/></svg>",
    profile:    "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2'/><circle cx='12' cy='7' r='4'/></svg>",
    referral:   "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2'/><circle cx='9' cy='7' r='4'/><path d='M23 21v-2a4 4 0 0 0-3-3.87'/><path d='M16 3.13a4 4 0 0 1 0 7.75'/></svg>",
    datahub:    "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><rect x='3' y='3' width='7' height='9' rx='1'/><rect x='14' y='3' width='7' height='5' rx='1'/><rect x='14' y='12' width='7' height='9' rx='1'/><rect x='3' y='16' width='7' height='5' rx='1'/></svg>",
    marketclose:"<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M17 18a5 5 0 0 0-10 0'/><line x1='12' y1='2' x2='12' y2='9'/><line x1='4.22' y1='10.22' x2='5.64' y2='11.64'/><line x1='1' y1='18' x2='3' y2='18'/><line x1='21' y1='18' x2='23' y2='18'/><line x1='18.36' y1='11.64' x2='19.78' y2='10.22'/><line x1='23' y1='22' x2='1' y2='22'/></svg>",
    ipo:        "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M22 12h-4l-3 9L9 3l-3 9H2'/></svg>",
    paper:      "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><rect x='2' y='5' width='20' height='14' rx='2'/><line x1='2' y1='10' x2='22' y2='10'/></svg>",
    journal:    "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M4 19.5A2.5 2.5 0 0 1 6.5 17H20'/><path d='M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'/></svg>",
    tools:      "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z'/></svg>",
    quiz:       "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><circle cx='12' cy='8' r='6'/><path d='M15.477 12.89L17 22l-5-3-5 3 1.523-9.11'/></svg>",
    challenges: "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><polyline points='22 12 16 12 14 15 10 15 8 12 2 12'/><path d='M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'/></svg>",
    momentum:   "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><polyline points='23 6 13.5 15.5 8.5 10.5 1 18'/><polyline points='17 6 23 6 23 12'/></svg>",
    smartwatch: "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9'/><path d='M13.73 21a2 2 0 0 1-3.46 0'/></svg>",
    watchlist:  "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z'/></svg>",
    settings:   "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><circle cx='12' cy='12' r='3'/><path d='M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'/></svg>",
    morning:    "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><circle cx='12' cy='12' r='5'/><line x1='12' y1='1' x2='12' y2='3'/><line x1='12' y1='21' x2='12' y2='23'/><line x1='4.22' y1='4.22' x2='5.64' y2='5.64'/><line x1='18.36' y1='18.36' x2='19.78' y2='19.78'/><line x1='1' y1='12' x2='3' y2='12'/><line x1='21' y1='12' x2='23' y2='12'/><line x1='4.22' y1='19.78' x2='5.64' y2='18.36'/><line x1='18.36' y1='5.64' x2='19.78' y2='4.22'/></svg>",
    share:      "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><circle cx='18' cy='5' r='3'/><circle cx='6' cy='12' r='3'/><circle cx='18' cy='19' r='3'/><line x1='8.59' y1='13.51' x2='15.42' y2='17.49'/><line x1='15.41' y1='6.51' x2='8.59' y2='10.49'/></svg>",
    prodesk:    "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><rect x='3' y='4' width='18' height='14' rx='2'/><path d='M7 14l3-3 2 2 5-5'/><path d='M8 21h8'/></svg>",
    sub:        "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><polygon points='12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2'/></svg>",
    news:       "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 0-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2'/><path d='M18 14h-8'/><path d='M15 18h-5'/><path d='M10 6h8v4h-8V6z'/></svg>",
    studio:     "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><rect x='3' y='3' width='18' height='18' rx='2'/><circle cx='8.5' cy='8.5' r='1.5'/><path d='M21 15l-5-5L5 21'/></svg>",
  };

  var sections = [
    {title:"Pro Trader Desk", items:[
      {id:"prodesk",    label:"Pro Trader Desk (Journal + AI Mentor)", sub:"Log trades, win rate, top mistake, live-data mentor"},
    ]},
    {title:"Daily Momentum", items:[
      {id:"momentum",   label:"Today's Momentum Stocks", sub:"Large, Mid and Small Cap ranked by highs, volume, candles and news (subscribers)"},
    ]},
    {title:"AI Alert Bot", items:[
      {id:"smartwatch", label:"Smart Watchlist Bot",   sub:"Candle + breakout voice alerts (2 stocks free)"},
    ]},
    {title:"Practice & Learning", items:[
      {id:"portfolio",  label:"Portfolio Analytics",  sub:"AI analyzes your holdings (educational)"},
      {id:"paper",      label:"Paper Trading",         sub:"Virtual Rs 5L  practice free"},
      {id:"quiz",       label:"Daily Quiz",            sub:"Earn XP and badges"},
      {id:"challenges", label:"Challenges",            sub:"Skill milestones and XP rewards"},
      {id:"watchlist",  label:"My Watchlist",          sub:"Track favorite stocks"},
    ]},
    {title:"Tools & Calculators", items:[
      {id:"datahub",  label:"Data Hub",             sub:"Indices, breadth, options, FII/DII in one place"},
      {id:"voice",    label:"Voice Market Co-Pilot",  sub:"Ask by voice in Telugu, Hindi or English"},
      {id:"backtest", label:"Backtesting",          sub:"Test strategies on historical data"},
      {id:"strategy", label:"Strategy Builder",     sub:"Create custom buy/sell rules"},
      {id:"journal",  label:"Trading Journal",      sub:"Track trades and P&L history"},
      {id:"tools",    label:"Risk Calculator",      sub:"R:R ratio, position size, Greeks"},
    ]},
    {title:"Account & Settings", items:[
      {id:"profile",    label:"Profile",            sub:"Personal info, KYC, preferences"},
      {id:"morning",    label:"Morning Pulse",      sub:"AI overnight + market briefing"},
      {id:"marketclose",label:"Market Close Summary",sub:"Today's recap and tomorrow's watch"},
      {id:"news",       label:"Market News",        sub:"Live news feed from ET Markets"},
      {id:"ipo",        label:"IPO Center Pro",       sub:"Live IPO list when the feed answers, plus IPO basics"},
      {id:"settings",   label:"Settings",           sub:"Alerts, notifications, preferences"},
      {id:"referral",   label:"Refer & Earn",       sub:"Invite friends, unlock Premium"},
      {id:"share",      label:"Share Posters",      sub:"Create shareable market posters"},
      {id:"studio",     label:"Social Studio",       sub:"Auto news posters, preview, download, Post Now"},
      {id:"newsstudio", label:"AI News Studio",       sub:"Real headlines, AI sentiment, shareable cards"},
      {id:"academy",    label:"Trading Academy",       sub:"Structured lessons, quizzes, real progress tracking"},
      {id:"aimentor",   label:"AI Mentor",              sub:"Ask trading questions, offline rule-based answers"},
      {id:"optionsintelpro", label:"Options Intelligence Pro", sub:"Greeks, Max Pain, PCR, IV Crush analytics"},
      {id:"pazones", label:"Smart Price Action Zones", sub:"Historical support/resistance zones - educational analysis"},
      {id:"rangeintel", label:"Range Intelligence", sub:"Any stock: 3-month range, support and resistance counts, Telugu / Hindi / English"},
      {id:"mtfcandles", label:"Multi-TF Candle Station", sub:"Multi-timeframe candles and range structure - educational analysis"},
      {id:"stockresearchpro", label:"AI Stock Research Pro", sub:"Real technical analysis, honest data-availability"},
      {id:"marketreplay", label:"Market Replay Simulator", sub:"Replay real historical candles, mark your decisions"},
      {id:"econcalendar", label:"Economic Calendar Pro", sub:"Results, F&O ban list, IPOs, RBI and Fed dates, expiry"},
      {id:"fiidii", label:"FII / DII Activity", sub:"Daily institutional cash flow from NSE"},
      {id:"rotation", label:"Sector Rotation", sub:"Leading and lagging sectors vs NIFTY 50"},
      {id:"marketheatmap", label:"Market Heatmap Pro", sub:"NIFTY 50, Bank Nifty and sector heatmaps"},
      {id:"dividendtracker", label:"Dividend Tracker Pro", sub:"Dividend dates and yield explained"},
      {id:"globalmarketspro", label:"Global Markets Dashboard Pro", sub:"Global indices, crude, dollar and more"},
      {id:"alertcenterpro", label:"Alert Center Pro", sub:"Manage your own alert rules, saved locally"},
      {id:"sub",        label:"Go Premium",         sub:"Unlock unlimited features", action:true},
    ]},
  ];

  return (
    <div style={{background:BG,minHeight:"100vh",paddingBottom:80,fontFamily:"Inter,Arial,sans-serif"}}>
      <div style={{background:BG,padding:"24px 16px 16px",borderBottom:"1px solid "+BORDER}}>
        <div style={{fontSize:22,fontWeight:900,color:T1}}>More Features</div>
        <div style={{fontSize:12,color:T2,marginTop:4}}>Tools, practice, account settings</div>
      </div>
      <div style={{padding:"12px 16px"}}>
        {sections.map(function(sec){
          return (
            <div key={sec.title} style={{marginBottom:16}}>
              <div style={{fontSize:12,fontWeight:700,color:T3,letterSpacing:1,marginBottom:12,paddingLeft:4}}>{sec.title.toUpperCase()}</div>
              <div style={{background:CARD,border:"1px solid "+BORDER,borderRadius:16,overflow:"hidden"}}>
                {sec.items.map(function(item,i){
                  var isAction = !!item.action;
                  var iconBg = isAction ? "rgba(37,99,235,0.08)" : CARD2;
                  var iconBorder = isAction ? BLUE : BORDER;
                  var iconColor = isAction ? BLUE : T2;
                  return (
                    <div key={item.id} onClick={function(){props.setTab(item.id);}} style={{display:"flex",alignItems:"center",gap:12,padding:"16px 16px",borderBottom:i<sec.items.length-1?"1px solid "+BORDER2:"none",cursor:"pointer"}}>
                      <div style={{width:40,height:40,borderRadius:12,background:iconBg,border:"1px solid "+iconBorder,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,color:iconColor}} dangerouslySetInnerHTML={{__html:ICONS[item.id]||ICONS.tools}}/>
                      <div style={{flex:1}}>
                        <div style={{fontSize:14,fontWeight:700,color:isAction?BLUE:T1}}>{item.label}</div>
                        <div style={{fontSize:12,color:T2,marginTop:4}}>{item.sub}</div>
                      </div>
                      <span style={{color:T3,fontSize:18}}>&#8250;</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AppInner() {
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system

  var liveNewsData = useLiveNews();
  // Dec 23: the ONE global market data store (state/MarketDataContext.jsx), started at the app root.
  var mm = useMarketData() || {};
  // SAFETY PATCH: watchlistAlerts engine unmounted - see notes above.
  var LIVE_NEWS = liveNewsData.news;
  function getSess(){
    try{var s=JSON.parse(localStorage.getItem("bp_sess")||"null");if(s&&s.name&&s.phone)return s;return null;}catch(e){return null;}
  }
  var saved = getSess();
  var [splash,setSplash] = useState(true);
  // No welcome popup on open: a pro terminal opens straight onto Home.
  var [showTutorial,setShowTutorial] = useState(false);
  var [user,setUser] = useState(saved);
  // Latest user for navigation callbacks (history listener is set up once).
  var userRef = useRef(saved);
  userRef.current = user;
  // Login modal: opened by the Login / Sign Up button or a screen in LOGIN_TABS.
  var [loginOpen,setLoginOpen] = useState(false);
  var [loginReason,setLoginReason] = useState(null);
  var pendingTab = useRef(null);
  function openLogin(t){
    pendingTab.current = t || null;
    setLoginReason(loginReasonFor(t, LOGIN_TABS));
    setLoginOpen(true);
  }
  function closeLogin(){ pendingTab.current = null; setLoginOpen(false); }
  var [tab,setTabState] = useState("home");
  // ---- Navigation with real browser history ---------------------------------
  // Every screen change pushes one history entry, so Back (the in-app arrow,
  // the browser button or the Android gesture) returns to the PREVIOUS screen
  // at once - with its scroll position - instead of always jumping to Home.
  var tabRef = useRef("home");
  var navStack = useRef([]);
  var scrollMem = useRef({});
  var restoreTab = useRef(null);
  function rememberScroll(cur){
    try{
      var el = colScrollRef.current && colScrollRef.current.scrollTop ? colScrollRef.current : shellScrollRef.current;
      scrollMem.current[cur] = el ? el.scrollTop : 0;
    }catch(e){}
  }
  function setTab(newTab){
    if(!newTab) return;
    if(needsLogin(newTab, userRef.current)){ openLogin(newTab); return; }
    var cur = tabRef.current;
    if(newTab == cur) return;
    var st = navStack.current;
    if(st.length && st[st.length-1] == newTab){ goBack(newTab); return; }
    rememberScroll(cur);
    st.push(cur);
    if(st.length > 60) st.shift();
    try{ window.history.pushState({ tab:newTab, depth:st.length }, "", ""); }catch(e){}
    tabRef.current = newTab;
    setTabState(newTab);
  }
  function goBack(fallback){
    if(navStack.current.length){
      try{ window.history.back(); return; }catch(e){}
    }
    setTab(fallback || "home");
  }
  // Symbol for Scalper Mode, set by a Home "Scalp" button (null = NIFTY).
  var [scalpSym,setScalpSym] = useState(null);
  function openScalper(sym){ setScalpSym(sym || null); setTab("scalper"); }
  // Section to open in Options Intelligence Pro when a Home tile is tapped.
  var [optsSection,setOptsSection] = useState(null);
  function openOptionsPro(section){ setOptsSection(section || null); setOptsTool(!!section); setTab("optionsintelpro"); }
  // True while an Options tool (not the hub list) is open: that view is full screen.
  var [optsTool,setOptsTool] = useState(false);
  var [selectedStock,setSelectedStock] = useState(null);
  var [academyDeepLink,setAcademyDeepLink] = useState(null);
  var [learnTopicDeepLink,setLearnTopicDeepLink] = useState(null);
  var [sidebar,setSidebar] = useState(false);
  var [brightness,setBrightness] = useState(function(){ try{ return parseInt(localStorage.getItem("bp_brightness")||"100"); }catch(e){ return 100; } });
  useEffect(function(){
    function onB(e){ try{ setBrightness(e.detail); }catch(err){} }
    try{ window.addEventListener("bp_brightness_change",onB); }catch(e){}
    return function(){ try{ window.removeEventListener("bp_brightness_change",onB); }catch(e){} };
  },[]);
  var responsive = useResponsive(); // canonical breakpoint source (Stage 2A)
  var [briefing,setBriefing] = useState("");
  var [briefingLoading,setBriefingLoading] = useState(false);
  var [glTab,setGlTab] = useState("gainers");
  var [isPrem,setIsPrem] = useState(function(){
    try{var u=JSON.parse(localStorage.getItem("bp_sess")||"{}");return u.isPrem||u.isAdmin||false;}catch(e){return false;}
  });
  var isAdmin = (user&&user.isAdmin) || false;
  // AI Candle and Voice Alert Bot: one poller for the whole app (real candles, market hours only).
  var botStatus = useMarketBackgroundRun(isPrem || isAdmin, !!user);
  // Range Intelligence (Dec 22): the one stock view. Every stock tap and the top search open it.
  var [rangeStock,setRangeStock] = useState(null);
  var [rangeBack,setRangeBack] = useState("home");
  function openRange(s){
    var sym = typeof s == "string" ? s : (s && (s.sym || s.symbol));
    if(!sym) return;
    setRangeStock({ sym:String(sym).toUpperCase(), name:(s && typeof s != "string" && s.name) || null });
    setRangeBack(tab == "rangeintel" ? rangeBack : tab);
    setTab("rangeintel");
  }
  // Live tools opened from a hub (Options Live Tools, Markets tool row). Range Intelligence opens its stock picker.
  function openTool(t){
    if(t == "rangeintel"){ setRangeStock(null); setRangeBack(tab); }
    setTab(t);
  }
  function openMarketTool(id){
    if(id == "oibuild") openOptionsPro("live");
    else if(id == "payoff") openOptionsPro("payoff");
    else openTool(id);
  }
  var trialStart = saved&&saved.trialStart?saved.trialStart:Date.now();
  var trialDays  = Math.max(0,7-Math.floor((Date.now()-trialStart)/(1000*60*60*24)));

  useEffect(function(){
    var t=setTimeout(function(){setSplash(false);},1500);
    // Register service worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(function(){});
    }
    // Inject CSS animations
    if (!document.getElementById("bp-global-css")) {
      var el = document.createElement("style");
      el.id = "bp-global-css";
      el.textContent = "@keyframes slideDown{from{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}} @keyframes slideIn{from{opacity:0;transform:translateX(16px)}to{opacity:1;transform:translateX(0)}} @keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}} @keyframes fadeIn{from{opacity:0}to{opacity:1}} @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}} body{background:var(--bp-bg,#FFFFFF);color:var(--bp-text,#0F172A);} * {-webkit-tap-highlight-color:transparent;} body,table,input,button{font-variant-numeric:tabular-nums;} input,select,textarea{color:var(--bp-text,#0F172A);border-color:var(--bp-border,#E2E8F0);} ::-webkit-scrollbar{width:2px;height:2px} ::-webkit-scrollbar-track{background:transparent} ::-webkit-scrollbar-thumb{background:var(--bp-border,#E2E8F0);border-radius:10px}";
      document.head.appendChild(el);
    }
    return function(){clearTimeout(t);};
  },[]);

  // Browser / gesture Back: show the screen saved in that history entry.
  useEffect(function(){
    try{ window.history.replaceState({ tab:"home", depth:0 }, "", ""); }catch(e){}
    function onPop(e){
      var st = e && e.state;
      if(st && st.bpNewsReader) return;
      var t = st && st.tab ? st.tab : "home";
      if(needsLogin(t, userRef.current)) t = "home";
      var depth = st && st.depth != null ? Number(st.depth) : 0;
      navStack.current = navStack.current.slice(0, Math.max(0, depth));
      if(t == tabRef.current) return;
      rememberScroll(tabRef.current);
      restoreTab.current = t;
      tabRef.current = t;
      setTabState(t);
    }
    window.addEventListener("popstate", onPop);
    return function(){ window.removeEventListener("popstate", onPop); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  useEffect(function(){
    if(!document.getElementById("bp-css")){
      var el=document.createElement("style");
      el.id="bp-css";
      el.textContent="::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:var(--bp-border,#E2E8F0);border-radius:3px}"+
        "body{-webkit-user-select:none;user-select:none;}"+
        "input,textarea,[contenteditable=\"true\"],[contenteditable=\"\"]{-webkit-user-select:text;user-select:text;}"+
        "@keyframes bp-pulse{0%,100%{opacity:1}50%{opacity:0.3}}";
      document.head.appendChild(el);
    }
  },[]);

  // Clean tab switching: every screen is rendered by renderScreen() with
  // tab-gated conditionals inside ErrorBoundary key={tab}, so the previous
  // view fully unmounts. The scroll containers are reset as well, so a new
  // tab never opens half-way down because the last one was scrolled.
  var colScrollRef = useRef(null);
  var shellScrollRef = useRef(null);
  useEffect(function(){
    var y = restoreTab.current == tab ? (scrollMem.current[tab] || 0) : 0;
    restoreTab.current = null;
    function put(){
      try{ if(colScrollRef.current) colScrollRef.current.scrollTop = y; }catch(e){}
      try{ if(shellScrollRef.current) shellScrollRef.current.scrollTop = y; }catch(e){}
    }
    put();
    if(y > 0){ try{ requestAnimationFrame(put); setTimeout(put, 120); }catch(e){} }
  },[tab]);

  // Fetch the code of the most used screens in the background once the app is idle,
  // so opening them (and coming Back to them) never waits on a download.
  useEffect(function(){
    var loaders = [
      function(){ return import("./screens/StockRange"); },
      function(){ return import("./screens/OptionsIntelPro"); },
      function(){ return import("./screens/sector/SectorView"); },
      function(){ return import("./screens/SearchScreen"); },
      function(){ return import("./screens/Guardian"); },
      function(){ return import("./screens/ScalperMode"); },
      function(){ return import("./screens/Alerts"); },
      function(){ return import("./screens/PaperTrading"); },
      function(){ return import("./screens/FiiDiiScreen"); }
    ];
    var idle = typeof window != "undefined" && window.requestIdleCallback ? window.requestIdleCallback : function(fn){ return setTimeout(fn, 2500); };
    var h = idle(function(){ loaders.forEach(function(l){ try{ l().catch(function(){}); }catch(e){} }); });
    return function(){ try{ if(window.cancelIdleCallback) window.cancelIdleCallback(h); else clearTimeout(h); }catch(e){} };
  },[]);


  function login(u){
    if(!u.trialStart)u.trialStart=Date.now();
    setUser(u);setIsPrem(u.isPrem||u.isAdmin||false);
    try{localStorage.setItem("bp_sess",JSON.stringify(u));}catch(e){}
    userRef.current = u;
    setLoginOpen(false);
    // Continue to the screen that asked for login (e.g. Smart Watchlist Bot).
    var next = pendingTab.current;
    pendingTab.current = null;
    if(next) setTab(next);
  }
  function logout(){
    setUser(null);setIsPrem(false);
    try{localStorage.removeItem("bp_sess");}catch(e){}
    userRef.current = null;
    setSidebar(false);
    // Back to the public landing page: every other screen needs an account.
    if(needsLogin(tabRef.current, null)) setTab("home");
  }
  function upgrade(plan){
    var nu=Object.assign({},user,{isPrem:true,plan:plan.id});
    setIsPrem(true);setUser(nu);
    try{localStorage.setItem("bp_sess",JSON.stringify(nu));}catch(e){}
    setTab("home");
  }
  function loadBriefing(){
    setBriefingLoading(true);
    fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:[{role:"user",content:"Brief Indian stock market educational summary 80 words. Educational only. End with: Educational only. Not investment advice."}],max_tokens:200})})
      .then(function(r){return r.json();})
      .then(function(d){setBriefing(d&&d.ok&&d.text?d.text:"AI briefing temporarily unavailable.");setBriefingLoading(false);})
      .catch(function(){setBriefing("Could not load. Check internet.");setBriefingLoading(false);});
  }

  // Side menu (menu button, top left, after login). Dec 18: each feature has
  // ONE home. Home shows the 4 core tools (Scalper Mode, Live Scanner,
  // Options Intelligence, Voice Alerts) and the one top nav row holds
  // Markets / Scanner / Options / FII/DII / News / Portfolio. The secondary tools (Paper Trading, Trading Journal,
  // Heatmap, Economic Calendar, Tools Hub, Learn) sit here on phones and in
  // the header More menu on laptops.
  // Side menu = the phone's "More": secondary tools only. Home, Markets,
  // Scanner, Options, FII/DII, News and Portfolio sit in the one top row.
  var navItems=[
    {label:"Today's Momentum Stocks",id:"momentum"},
    {label:"Paper Trading",id:"paper"},{label:"Trading Journal",id:"journal"},
    {label:"Heatmap",id:"marketheatmap"},{label:"Economic Calendar",id:"econcalendar"},
    {label:"Tools Hub",id:"tools"},{label:"Learn",id:"academy"},
    {label:"Candle Detector",id:"detector"},{label:"Market Analysis",id:"analysis"},
    {label:"AI Chat",id:"ai"},{label:"Quiz",id:"quiz"},
    {label:"Settings",id:"settings"},{label:"More",id:"more"},
  ];
  // Daily Market Banner (Download / Share): admin only, its own menu entry, not on Home.
  if(isAdmin) navItems.splice(navItems.length - 2, 0, {label:"Daily Market Banner",id:"banner"});

  var hp={news:LIVE_NEWS,briefing:briefing,briefingLoading:briefingLoading,
    onBriefing:loadBriefing,user:user,setTab:setTab,glTab:glTab,setGlTab:setGlTab};

  var KNOWN_TABS = ["home","markets","indices","scan","scanner","learn","ai","briefing","alerts","settings","share","morning","commodity","watchlist","patterns","paper","news","candle","chart","detector","analysis","scalper","more","quiz","global","heatmap","fiidii","journal","prodesk","challenges","sub","oi","tools","breakdown","volspike","gap","rsiscan","macdscan","supertrend","orb","mf","portfolio","voice","backtest","strategy","profile","referral","datahub","marketclose","search","stockprofile","ipo","signals","optsell","optsellhub","guardian","expiryalerts","alerthistory","studio","newsstudio","academy","aimentor","optionsintelpro","stockresearchpro","marketreplay","econcalendar","fiidiipro","marketheatmap","dividendtracker","globalmarketspro","alertcenterpro","rangeintel","mtfcandles","marketmood","breakoutscan","smartwatch","pazones","sector","rotation","banner","swing","momentum"];

  function renderScreen(){
    // One shared market feed (mm) for every screen, header and ticker via
    // MarketDataProvider at the app root, so every tab shows the same prices.
    return (
      <ErrorBoundary key={tab}>
      <Suspense fallback={<Loader/>}>
        <AlertBanner/>
        {tab=="home"     ? <HomeScreen mm={mm} news={hp.news} briefing={hp.briefing} briefingLoading={hp.briefingLoading} onBriefing={hp.onBriefing} user={hp.user} setTab={hp.setTab} onScalp={openScalper} onOptions={openOptionsPro} onStock={openRange} glTab={hp.glTab} setGlTab={hp.setGlTab} isPrem={isPrem || isAdmin} isAdmin={isAdmin} onMenu={function(){setSidebar(true);}} onOpenAcademy={function(moduleId){ setAcademyDeepLink(moduleId); setTab("academy"); }} initialLearnTopic={learnTopicDeepLink} onLearnTopicConsumed={function(){setLearnTopicDeepLink(null);}} onLogin={function(){openLogin(null);}}/> : null}
        {tab=="markets"  ? <MarketsScreen setTab={setTab} onStock={openRange} onTool={openMarketTool}/> : null}
        {tab=="indices"  ? <MarketsScreen key="indices" initialTab="indices" setTab={setTab} onStock={openRange} onTool={openMarketTool}/> : null}
        {tab=="scan"     ? <ScannerScreen onStock={openRange} isPrem={isPrem || isAdmin} setTab={setTab}/> : null}
        {tab=="portfolio"? <PortfolioAnalyticsHome onBack={function(){goBack("home");}} /> : null}
        {tab=="voice"    ? <VoiceAssistant  setTab={setTab} onBack={function(){goBack("home");}} /> : null}
        {tab=="backtest" ? <Backtesting     setTab={setTab} onBack={function(){goBack("home");}} /> : null}
        {tab=="strategy" ? <StrategyBuilderHome onBack={function(){goBack("home");}} /> : null}
        {tab=="profile"  ? <Profile setTab={setTab} user={user} isPrem={isPrem} onBack={function(){goBack("home");}} /> : null}
        {tab=="referral" ? <ReferralSystem setTab={setTab} user={user} onBack={function(){goBack("home");}} /> : null}
        {tab=="datahub"  ? <DataHub setTab={setTab} onBack={function(){goBack("home");}} /> : null}
        {tab=="marketclose" ? <MarketCloseSummary setTab={setTab} onBack={function(){goBack("home");}} /> : null}
        {tab=="search"      ? <SearchScreen onBack={function(){goBack("home");}} onSelect={function(s){setSelectedStock(s);openRange(s);}} /> : null}
        {tab=="smartwatch"  ? <SmartWatchlist isPrem={isPrem || isAdmin} loggedIn={!!user} status={botStatus} setTab={setTab} onStock={openRange} onBack={function(){goBack("more");}}/> : null}
        {tab=="signals"     ? <SignalsPage setTab={setTab} onBack={function(){goBack("home");}} onStock={function(s){setSelectedStock(s);openRange(s);}}/> : null}
        {tab=="optsell"     ? <OptSellAcademy setTab={setTab} onBack={function(){goBack("learn");}}/> : null}
        {tab=="optsellhub"  ? <OptSellHub setTab={setTab} onBack={function(){goBack("home");}}/> : null}
        {tab=="guardian"    ? <Guardian setTab={setTab} onStock={openRange} onBack={function(){goBack("home");}}/> : null}
        {tab=="expiryalerts"? <ExpiryAlerts setTab={setTab} onBack={function(){goBack("home");}}/> : null}
        {tab=="alerthistory"? <AlertHistoryScreen onBack={function(){goBack("home");}}/> : null}
        {tab=="ipo"         ? <IPOCenterPro onBack={function(){goBack("home");}} /> : null}
        {tab=="scanner"  ? <ScanScreen setTab={setTab} onStock={function(s){setSelectedStock(s);openRange(s);}}/> : null}
        {tab=="learn"    ? <LearnScreen setTab={setTab}/> : null}
        {tab=="ai"       ? <AIScreen/> : null}
        {tab=="briefing" ? <AIBriefing/> : null}
        {tab=="alerts"   ? <AlertsScreen setTab={setTab}/> : null}
        {tab=="settings"  ? <SettingsScreen user={user} isPrem={isPrem} isAdmin={isAdmin} setTab={setTab} onLogout={logout}/> : null}
        {tab=="studio"    ? <SocialStudio setTab={setTab} isAdmin={isAdmin}/> : null}
        {tab=="newsstudio"? <NewsStudio news={LIVE_NEWS} onBack={function(){goBack("more");}}/> : null}
        {tab=="academy"   ? <AcademyHome initialModuleId={academyDeepLink} onBack={function(){setAcademyDeepLink(null);goBack("more");}} onOpenLearnTopic={function(topicId){ setLearnTopicDeepLink(topicId); setAcademyDeepLink(null); setTab("home"); }}/> : null}
        {tab=="aimentor"  ? <AIMentor onBack={function(){goBack("more");}} onOpenModule={function(){setTab("academy");}} onOpenLibrary={function(){setTab("academy");}} onOpenPractice={function(){setTab("academy");}}/> : null}
        {tab=="optionsintelpro" ? <OptionsIntelPro key={optsSection || "hub"} initialSection={optsSection || undefined} onBack={function(){setOptsSection(null);goBack("more");}} onOpenLiveChain={function(){setTab("oi");}} onOpenTool={openTool} onSectionChange={function(sec){setOptsTool(!!sec);}}/> : null}
        {tab=="stockresearchpro" ? <StockResearchPro onBack={function(){goBack("more");}}/> : null}
        {tab=="marketreplay" ? <MarketReplaySimulator onBack={function(){goBack("more");}}/> : null}
        {tab=="econcalendar" ? <EconomicCalendarPro onBack={function(){goBack("more");}}/> : null}
        {tab=="fiidiipro" || tab=="fiidii" ? <FiiDiiScreen setTab={setTab} onBack={function(){goBack("more");}}/> : null}
        {tab=="sector" ? <SectorView onStock={openRange} onBack={function(){goBack("home");}}/> : null}
        {tab=="rotation" ? <SectorView initialView="rotation" onStock={openRange} onBack={function(){goBack("home");}}/> : null}
        {tab=="marketheatmap" ? <MarketHeatmapPro onBack={function(){goBack("more");}}/> : null}
        {tab=="dividendtracker" ? <DividendTrackerPro onBack={function(){goBack("more");}}/> : null}
        {tab=="globalmarketspro" ? <GlobalMarketsPro onBack={function(){goBack("more");}}/> : null}
        {tab=="alertcenterpro" ? <AlertCenterPro onBack={function(){goBack("more");}}/> : null}
        {tab=="share"     ? <AdminShare isAdmin={isAdmin} setTab={setTab} onBack={function(){goBack("more");}}/> : null}
        {tab=="banner"    ? <DailyBannerScreen isAdmin={isAdmin} setTab={setTab}/> : null}
        {tab=="swing"     ? <SwingScreen isPrem={isPrem || isAdmin} setTab={setTab} onStock={openScalper}/> : null}
        {tab=="momentum"  ? <MomentumScreen isPrem={isPrem || isAdmin} setTab={setTab} onStock={openRange}/> : null}
        {tab=="morning"   ? <MorningPulse/> : null}
        {tab=="commodity" ? <CommodityScreen setTab={setTab}/> : null}
        {tab=="watchlist" ? <WatchlistScreen setTab={setTab}/> : null}
        {tab=="patterns"  ? <ChartPatterns/> : null}
        {tab=="paper"     ? <PaperTrading isPrem={isPrem} setTab={setTab}/> : null}
        {tab=="news"     ? <NewsScreen news={LIVE_NEWS} overnightNews={liveNewsData.overnightNews} isAdmin={isAdmin} setTab={setTab}/> : null}
        {tab=="candle"   ? <CandleScreen setTab={setTab}/> : null}
        {tab=="chart"    ? <ChartEngine setTab={setTab}/> : null}
        {tab=="detector" ? <CandleDetector setTab={setTab}/> : null}
        {tab=="analysis" ? <MarketAnalysis/> : null}
        {tab=="scalper"  ? <ScalperMode setTab={setTab} symbol={scalpSym} onSymbol={setScalpSym} isPrem={isPrem || isAdmin} onBack={function(){goBack("home");}}/> : null}
        {tab=="more"     ? <MoreScreen setTab={setTab}/> : null}
        {tab=="quiz"       ? <QuizScreen setTab={setTab}/> : null}
        {tab=="global"     ? <GlobalMarketsPro onBack={function(){goBack("more");}}/> : null}
        {tab=="heatmap"    ? <MarketHeatmapLive onStock={openRange}/> : null}
        {tab=="prodesk"    ? <ProTraderDesk onBack={function(){goBack("more");}}/> : null}
        {tab=="journal"    ? <TradingJournalHome onBack={function(){goBack("more");}}/> : null}
        {tab=="challenges" ? <ChallengesScreen/> : null}
        {tab=="sub"        ? <SubScreen isPrem={isPrem} trialDays={trialDays} onUpgrade={upgrade}/> : null}
        {tab=="oi"       ? <OIChain/> : null}
        {tab=="pazones"  ? <PriceActionZones onBack={function(){goBack("more");}} setTab={setTab}/> : null}
        {tab=="rangeintel" ? <StockRange stock={rangeStock} onBack={function(){goBack(rangeBack || "home");}} isPrem={isPrem || isAdmin} setTab={setTab}/> : null}
        {tab=="mtfcandles" ? <MultiTfStation setTab={setTab} mm={mm}/> : null}
        {tab=="marketmood" ? <MarketMood mm={mm} onClose={function(){goBack("home");}}/> : null}
        {tab=="breakoutscan" ? <BreakoutScanner onStock={openRange} onBack={function(){goBack("home");}}/> : null}
        {tab=="tools"    ? <ToolsScreen/> : null}
        {KNOWN_TABS.indexOf(tab)==-1 ? <MoreScreen setTab={setTab}/> : null}
      </Suspense>
      </ErrorBoundary>
    );
  }

  if(splash) return <SplashScreen onDone={function(){setSplash(false);}}/>;

  // No login wall: visitors see the app; the login modal opens on demand.
  var loginModal = loginOpen ? <LoginScreen onLogin={login} onClose={closeLogin} reason={loginReason}/> : null;

  var tutorialOverlay = showTutorial ? <FirstRunTutorial onClose={function(){setShowTutorial(false);}}/> : null;

  // Responsive breakpoints - canonical source is responsiveRegistry.js via
  // useResponsive() (Stage 2A/2B). Device-class booleans map cleanly to
  // canonical breakpoint ids with zero raw width math of their own.
  var bp = responsive.breakpoint;
  var isMobile = bp=="xs" || bp=="sm";
  var isTablet = bp=="md";
  var isDesktop = !isMobile && !isTablet; // lg/xl/xxl/tv/tv4k
  var isXxl = bp=="xxl";
  var isTvClass = bp=="tv" || bp=="tv4k"; // Stage 2D not built yet - dedicated TV shell out of scope here

  // STAGE 2B - device-native desktop geometry, keyed directly to canonical
  // breakpoint (Stage-2A's temporary 1440-boundary debt variables deleted,
  // no longer needed). lg = no right panel, maximize workspace room.
  // xl/xxl = left rail + center + right panel, no zoom.
  // tv/tv4k = Stage 2D not built yet; preserving their EXACT current
  // zoomed behavior unchanged (flagged here, not silently decided) since
  // removing zoom for lg/xl/xxl must not silently change tv/tv4k too.
  // Pro terminal screens (Home, Scanner, Options Intelligence Pro, AI
  // Guardian) use the full width, so the right panel is hidden on them.
  var full = FULL_SCREEN[tab] || null;
  if(full && full.onlyWhen == "optsTool" && !optsTool) full = null;
  var showRightPanel = !full && (bp=="xl" || isXxl || isTvClass) && tab!="home" && tab!="scan" && tab!="optionsintelpro" && tab!="guardian";
  var rightW = 280;
  var shellMax = isXxl?2200:(isTvClass?2200:1800);
  var shellPad = tab=="home" ? 8 : (full ? 0 : (isXxl?32:(isTvClass?32:24)));
  var shellGap = isXxl?28:(isTvClass?28:24);
  var zoomLevel = isTvClass?1.5:1; // lg/xl/xxl: no zoom (locked contract). tv/tv4k: unchanged current value.
  var centerMaxW = isDesktop ? "none" : (isTablet ? 1000 : 430);

  // The mobile app column (unchanged on mobile).
  var appColumn = (
    <div style={{position:"relative",width:"100%",maxWidth:centerMaxW,margin:"0 auto",height:isDesktop?"100%":"100vh",fontFamily:"Inter,Arial,sans-serif",background:theme.c.bg,filter:brightness!=100?"brightness("+(brightness/100)+")":"none",display:"flex",flexDirection:"column"}}>
      <div ref={colScrollRef} style={{flex:1,minHeight:0,overflowY:"auto",overflowX:"hidden"}}>
        {/* Dec 21: Scalper Mode on phone / tablet hides the logo bar, ticker and tabs; it draws its own 44px bar (Back, stock tabs, + Add). */}
        {!isDesktop && !full && tab!="home"&&tab!="alerts"&&tab!="scan"&&tab!="guardian"&&tab!="optsell"&&tab!="optsellhub"&&tab!="signals"&&tab!="settings"&&tab!="search" ? <TopBar isPrem={isPrem} trialDays={trialDays} setTab={setTab} user={user} onLogin={function(){openLogin(null);}} onMenu={function(){setSidebar(true);}} onSub={function(){setTab("sub");}}/> : null}
        {/* Dec 18: ONE top navigation row on phone / tablet after login (no bottom bar). Home draws its own under its header. */}
        {!isDesktop && showMainNav(user) && tab!="home" && !full ? <MainNav variant="row" tab={tab} setTab={setTab} isAdmin={isAdmin} onMore={function(){setSidebar(true);}}/> : null}
        {/* Dec 23: full-screen views without their own bar get the shared 44px Back bar. */}
        {full && !full.own ? <FullScreenBar title={full.title} onBack={function(){goBack("home");}}/> : null}
        {/* SAFETY PATCH: PatternAlertBanner removed with its fake data source. */}
        <OfflineBanner/>
        {renderScreen()}
      </div>
      {/* BUILD FIX: ExpiryAlertPopup render removed with its import above. */}
      {/* No alert-permission banner on open: alerts ask for permission from Settings and the Watchlist Bot. */}
      <DisclaimerTicker wrap={!isDesktop && tab=="scalper"}/>
      {sidebar?(
        <div style={{position:"absolute",top:0,left:0,right:0,bottom:0,zIndex:200,display:"flex"}}>
          <div style={{width:260,background:theme.c.card,borderRight:"1px solid "+theme.c.border,display:"flex",flexDirection:"column",boxShadow:"4px 0 24px rgba(0,0,0,0.1)"}}>
            <div style={{padding:"24px 16px",borderBottom:"1px solid "+theme.c.border2}}>
              {user ? (
              <div style={{display:"flex",flexDirection:"column",gap:16}}>
              <BrandLogo size={26} fontSize={16}/>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <div style={{width:40,height:40,borderRadius:"50%",background:"#2563EB",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:900,color:"#fff"}}>{user.name[0].toUpperCase()}</div>
                <div>
                  <div style={{fontSize:14,fontWeight:800,color:theme.c.text1}}>{user.name}</div>
                  <div style={{fontSize:12,color:theme.c.text3}}>{user.phone}</div>
                </div>
              </div>
              </div>
              ) : (
              <div style={{display:"flex",flexDirection:"column",alignItems:"flex-start",gap:12}}>
                <BrandLogo size={26} fontSize={16}/>
              </div>
              )}
            </div>
            <div style={{flex:1,overflowY:"auto",overflowX:"hidden",padding:"8px 0"}}>
              {navItems.map(function(item){
                var act=tab==item.id;
                return (
                  <button key={item.id} style={{width:"100%",boxSizing:"border-box",background:act?theme.c.blueSoft:"none",border:"none",borderLeft:act?"3px solid "+theme.c.blue:"3px solid transparent",padding:"12px 16px",display:"flex",alignItems:"center",cursor:"pointer",fontFamily:"inherit",textAlign:"left"}} onClick={function(){setTab(item.id);setSidebar(false);}}>
                    <span style={{fontSize:14,fontWeight:act?700:500,color:act?theme.c.blue:theme.c.text2}}>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div style={{padding:"16px",borderTop:"1px solid "+theme.c.border2}}>
              <div style={{fontSize:12,color:theme.c.text3,marginBottom:12,lineHeight:1.6}}>! {DISCLAIMER}</div>
              {user ? <button style={{width:"100%",boxSizing:"border-box",background:"rgba(220,38,38,0.08)",border:"1px solid rgba(220,38,38,0.3)",borderRadius:10,padding:"12px",color:theme.c.down,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}} onClick={logout}>Logout</button> : null}
            </div>
          </div>
          <div style={{flex:1,background:"rgba(0,0,0,0.3)"}} onClick={function(){setSidebar(false);}}></div>
        </div>
      ):null}
    </div>
  );

  // MOBILE / TABLET: render the app column as-is (unchanged mobile UI).
  if(!isDesktop) return <>{appColumn}{tutorialOverlay}{loginModal}</>;

  // LAPTOP and above: premium full-width workstation around the app column.
  // No max-width cap, no centering - the shell fills the entire browser
  // width, matching a real trading-terminal layout instead of a centered
  // mobile container. tv/tv4k keep a generous cap only because those are
  // genuinely oversized displays where truly edge-to-edge content becomes
  // hard to read at a normal viewing distance - lg/xl/xxl (real laptop and
  // desktop monitors) get zero cap.
  var noShellCap = bp=="lg" || bp=="xl" || bp=="xxl";
  function onSelectStock(s){ setSelectedStock(s); openRange(s); }
  return (
    <div style={{width:"100%",height:"100vh",background:theme.c.bg,display:"flex",flexDirection:"column",fontFamily:"Inter,Arial,sans-serif",overflow:"hidden"}}>
      {full ? null : <GlobalHeader setTab={setTab} onSelectStock={onSelectStock} tab={tab} user={user} isAdmin={isAdmin} onLogout={logout} onLogin={function(){openLogin(null);}}/>}
      <div style={{flex:1,width:"100%",maxWidth:noShellCap?"none":shellMax,margin:noShellCap?0:"0 auto",display:"grid",gridTemplateColumns:showRightPanel?"minmax(0, 1fr) "+rightW+"px":"minmax(0, 1fr)",gap:shellGap,padding:(shellPad/2)+"px "+shellPad+"px",boxSizing:"border-box",minHeight:0}}>
        <div ref={shellScrollRef} style={{minWidth:0,height:"100%",overflowY:"auto",overflowX:"hidden",background:theme.c.bg}}>
          <div style={{zoom:isTvClass?zoomLevel:undefined,width:"100%"}}>
            {appColumn}
          </div>
        </div>
        {showRightPanel ? <DesktopRightSidebar setTab={setTab} width={rightW} onSelectStock={onSelectStock}/> : null}
      </div>
      {tutorialOverlay}
      {loginModal}
    </div>
  );
}

// --- DESKTOP LEFT SIDEBAR (280px) ---
// --- DESKTOP RIGHT SIDEBAR (320px) ---
function GlobalHeader(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var BG=theme.c.bg,CARD2=theme.c.card2,BD=theme.c.border,BD2=theme.c.border2,T1=theme.c.text1,T2=theme.c.text2,T3=theme.c.text3,BLUE=theme.c.blue;
  var [query,setQuery] = useState("");
  var [open,setOpen] = useState(false);
  var [profileOpen,setProfileOpen] = useState(false);
  var isDarkTheme = theme.c.scheme=="dark";
  var results = useStockSearch(query, 8).hits;
  function selectStock(s){
    props.onSelectStock(s);
    setQuery("");
  }
  return (
    <div style={{height:64,flexShrink:0,display:"flex",alignItems:"center",padding:"0 20px",borderBottom:"1px solid "+BD,gap:14,background:BG}}>
      <BrandLogo size={30} fontSize={17} onClick={function(){props.setTab("home");}}/>
      <MarketStatusDot/>
      {props.user ? <div style={{position:"relative",flex:1,maxWidth:200,minWidth:120}}>
        <input
          value={query}
          onChange={function(e){setQuery(e.target.value);}}
          onFocus={function(){setOpen(true);}}
          onBlur={function(){setTimeout(function(){setOpen(false);},150);}}
          placeholder="Search any NSE stock..."
          style={{width:"100%",boxSizing:"border-box",background:CARD2,border:"1px solid "+BD,borderRadius:11,padding:"8px 14px",color:T1,fontSize:13,fontFamily:"inherit"}}
        />
        {open && results.length>0 ? (
          <div style={{position:"absolute",top:"110%",left:0,right:0,background:theme.c.card,border:"1px solid "+BD,borderRadius:10,overflow:"hidden",zIndex:30,boxShadow:"0 8px 24px rgba(0,0,0,0.4)"}}>
            {results.map(function(s){
              return (
                <div key={s.sym} onMouseDown={function(){selectStock(s);}} style={{padding:"8px 14px",cursor:"pointer",display:"flex",justifyContent:"space-between"}}>
                  <span style={{fontSize:12,fontWeight:700,color:T1}}>{s.sym}</span>
                  <span style={{fontSize:11,color:T2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",marginLeft:10}}>{s.name}</span>
                </div>
              );
            })}
          </div>
        ) : null}
      </div> : null}
      {/* Dec 18: ONE top navigation row (Home, Markets, Scanner, Options, FII/DII, News, Portfolio, More). */}
      {props.user ? <MainNav variant="header" tab={props.tab} setTab={props.setTab} isAdmin={props.isAdmin}/> : null}
      <div style={{flex:1}}></div>
      <button onClick={function(){theme.setTheme(isDarkTheme?"light":"dark");}} title={isDarkTheme?"Switch to Light":"Switch to Dark"} style={{background:"none",border:"1px solid "+BD,borderRadius:8,width:30,height:30,cursor:"pointer",color:T1,fontSize:14,display:"flex",alignItems:"center",justifyContent:"center"}}>{isDarkTheme?"\u2600":"\u263E"}</button>
      {props.user ? <MicNavButton onClick={function(){props.setTab("voice");}} color={T1} style={{width:30,height:30}}/> : null}
      {props.user ? <button onClick={function(){props.setTab("alerts");}} title="Alerts" style={{background:"none",border:"none",cursor:"pointer",color:T2,fontSize:18}}>&#128276;</button> : null}
      {!props.user ? <AuthButton onClick={props.onLogin}/> : (
      <div style={{position:"relative"}}>
        <button
          onClick={function(){setProfileOpen(function(p){return !p;});}}
          onBlur={function(){setTimeout(function(){setProfileOpen(false);},150);}}
          title="Profile" style={{background:"none",border:"none",cursor:"pointer",color:T2,fontSize:18}}>&#128100;</button>
        {profileOpen ? (
          <div style={{position:"absolute",top:"130%",right:0,minWidth:200,background:theme.c.card,border:"1px solid "+BD,borderRadius:10,overflow:"hidden",zIndex:30,boxShadow:"0 8px 24px rgba(0,0,0,0.4)"}}>
            <div style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",borderBottom:"1px solid "+BD2}}>
              <div style={{width:32,height:32,borderRadius:"50%",background:BLUE,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:900,color:"#fff",flexShrink:0}}>{props.user.name[0].toUpperCase()}</div>
              <div style={{minWidth:0}}>
                <div style={{fontSize:12,fontWeight:800,color:T1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{props.user.name}</div>
                <div style={{fontSize:11,color:T3}}>{props.user.phone}</div>
              </div>
            </div>
            <button onMouseDown={function(){props.setTab("profile");}} style={{width:"100%",boxSizing:"border-box",background:"none",border:"none",textAlign:"left",padding:"10px 14px",color:T2,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>View Profile</button>
            <button onMouseDown={props.onLogout} style={{width:"100%",boxSizing:"border-box",background:"rgba(239,68,68,0.08)",border:"none",textAlign:"left",padding:"10px 14px",color:"#EF4444",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Logout</button>
          </div>
        ) : null}
      </div>
      )}
    </div>
  );
}

function DesktopRightSidebar(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system

  var BG=theme.c.bgAlt,CARD=theme.c.card,CARD2=theme.c.card2,BD=theme.c.border,BD2=theme.c.border2,T1=theme.c.text1,T2=theme.c.text2,T3=theme.c.text3,BLUE=theme.c.blue,UP=theme.c.up,DOWN=theme.c.down;
  var W=props.width||320;
  var wl = useWatchlist();
  var [wlQuery,setWlQuery] = useState("");
  function Card(p){
    return (
      <div style={{background:BG,border:"1px solid "+BD,borderRadius:14,padding:12,marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
          <span style={{fontSize:12,fontWeight:800,color:T1}}>{p.title}</span>
          {p.action?<button onClick={p.onAction} style={{background:"none",border:"none",color:BLUE,fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>{p.action}</button>:null}
        </div>
        {p.children}
      </div>
    );
  }
  var filteredWl = wl.list.filter(function(sym){
    return wlQuery.length===0 || sym.toLowerCase().indexOf(wlQuery.toLowerCase())>=0;
  });
  return (
    <div style={{width:W,flexShrink:0,height:"calc(100vh - 88px)",position:"sticky",top:12,overflowY:"auto",overflowX:"hidden",paddingRight:4}}>
      <Card title="Watchlist" action="All" onAction={function(){props.setTab("watchlist");}}>
        <input
          value={wlQuery}
          onChange={function(e){setWlQuery(e.target.value);}}
          placeholder="Search watchlist..."
          style={{width:"100%",boxSizing:"border-box",background:CARD2,border:"1px solid "+BD,borderRadius:8,padding:"6px 10px",color:T1,fontSize:11,fontFamily:"inherit",marginBottom:8}}
        />
        {!wl.hasStoredWatchlist || wl.list.length===0 ? (
          <div style={{fontSize:11,color:T3,padding:"6px 0"}}>No watchlist symbols added yet</div>
        ) : filteredWl.length===0 ? (
          <div style={{fontSize:11,color:T3,padding:"6px 0"}}>No matches</div>
        ) : filteredWl.map(function(sym){
          var s = findInstrument(sym);
          return (
            <div key={sym} onClick={function(){props.onSelectStock({sym:sym,name:s?s.name:null});}} style={{display:"flex",justifyContent:"space-between",gap:8,padding:"6px 0",borderBottom:"1px solid "+BD2,cursor:"pointer"}}>
              <span style={{fontSize:11,fontWeight:700,color:T1}}>{sym}</span>
              <span style={{fontSize:10,color:T3,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s?s.name:"Open Range Intelligence"}</span>
            </div>
          );
        })}
      </Card>
      <Card title="Latest Alerts" action="All" onAction={function(){props.setTab("alerts");}}>
        <div style={{fontSize:11,color:T3}}>No alerts yet - set one up from any chart.</div>
      </Card>
    </div>
  );
}

// Wraps AppInner with the existing ThemeProvider (src/theme/ThemeProvider.jsx)
// - reusing the theme system already present in the project, not a new one.
export default function App(){
  return (
    <ThemeProvider>
      <MarketDataProvider>
        <AppInner/>
      </MarketDataProvider>
    </ThemeProvider>
  );
}
