// BreakoutPro - state/authGate.js
// Strict login guard. Before login only the public landing page (tab "home")
// opens; every other screen (Scalper, Scanner, Options, AI, More and all
// tools) opens the Login / Sign Up modal instead. After login everything
// unlocks. The bottom navigation bar is shown only to a logged-in user.
// Rules: no backtick, no triple-equals, ASCII only.

export var PUBLIC_TABS = { home:1 };

export var LOCKED_REASON = "Login to open your Pro workspace";

// True when this screen must ask a visitor to log in first.
export function needsLogin(tab, user){
  if(user) return false;
  if(!tab) return false;
  return PUBLIC_TABS[tab] != 1;
}

// The line shown on the login modal for a locked screen.
export function loginReasonFor(tab, reasons){
  if(!tab) return null;
  return (reasons && reasons[tab]) || LOCKED_REASON;
}

// The one top navigation row (Home, Markets, Scanner, Options, FII/DII, News,
// Portfolio, More) is part of the Pro workspace, so it shows only after
// login. Dec 18: it replaced the phone's bottom bar.
export function showMainNav(user){ return !!user; }
export var showBottomNav = showMainNav;
