// BreakoutPro - screens/home/homeModeLang.js
// Text for the Home breadth bar, trader-mode pills / panels and the Top
// Gainers / Losers / Volume Shockers card, in English, Telugu and Hindi.
// Telugu and Hindi live in homeModeLangTe.js / homeModeLangHi.js.
// Market terms (NIFTY, F&O, PCR, CPR, EMA, LTP, OI) stay English by design.
// Rules: no backtick, no triple-equals, ASCII only (non-ASCII is escaped).

import { TE } from "./homeModeLangTe";
import { HI } from "./homeModeLangHi";

var EN = {
  breadthTitle:"NSE Market Breadth",
  breadthSub:"Advance vs Decline - top 20 NIFTY 50 stocks, latest session",
  adv:"Advancing",
  dec:"Declining",
  unch:"Unchanged",
  strong:"Broad strength",
  weak:"Broad weakness",
  mixed:"Mixed",
  loading:"Loading...",
  unavailable:"Data unavailable right now.",
  none:"None today",
  mScalp:"Scalping",
  mOptions:"Options",
  mIntraday:"Intraday",
  mSwing:"Swing",
  mLong:"Long-Term",
  gainers:"Top Gainers",
  losers:"Top Losers",
  shockers:"Volume Shockers",
  moversTitle:"Market Movers",
  narrowest:"narrowest shown",
  fnoOnly:"F&O Only",
  moversNote:"Top 20 NIFTY 50 stocks, daily candles. Volume vs 15-day average.",
  noneGain:"No gainers in today's scan.",
  noneLose:"No losers in today's scan.",
  noneVol:"No stock above 1.5x volume today.",
  pinned:"Pinned Scalper",
  bigMovers:"Biggest movers today",
  bigNote:"Ranked by % move; beta data is not connected.",
  bull:"Bullish",
  bear:"Bearish",
  neutral:"Neutral",
  lastEod:"Last EOD",
  oiLine:"OI Pulse: coming soon - needs a live option chain.",
  fnoVolUp:"F&O Volume Gainers",
  fnoVolDn:"F&O Volume Losers",
  optNote:"Cash-market volume of F&O stocks (daily).",
  setupsLine:"{n} 1D breakout / breakdown setups in today's scan",
  openScanner:"Open scanner",
  pdhCross:"Prior-day High crossers",
  pdlCross:"Prior-day Low crossers",
  dayNote:"Latest session close vs the session before. Live intraday ticks are not connected.",
  swingTitle:"EMA breakouts & momentum",
  x20:"Crossed 20 EMA",
  x50:"Crossed 50 EMA",
  near20:"Near 20 EMA",
  mom5:"5D momentum",
  swingNote:"Daily closes; EMA 20/50 from about 3 months of candles.",
  noneSwing:"No EMA breakout or momentum setup today.",
  fundTitle:"Large & Mid-Cap watchlist",
  fundText:"Fundamentals feed not connected, so no picks are shown.",
  openWatch:"Open Watchlist",
  sectorTitle:"Sector Performance",
  sectorNote:"NSE sector indices, latest session change."
};

var TEXT = { en:EN, te:TE, hi:HI };

export function modeText(lang){ return TEXT[lang] || EN; }

export function fill(str, vars){
  return String(str || "").replace(/\{(\w+)\}/g, function(m, k){
    return vars && vars[k]!=undefined ? String(vars[k]) : "";
  });
}
