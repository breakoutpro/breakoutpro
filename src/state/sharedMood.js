import { createContext, useContext, createElement } from "react";

// BreakoutPro - src/state/sharedMood.js
// App.jsx runs the ONE market-mood poller (useMarketMood: index prices, VIX,
// crude, session, freshness). This context hands that same object to every
// screen, so Home, the index strip and AI Market Guardian show identical
// index values and timestamps instead of each screen polling on its own.
// useSharedMood() returns null outside the provider; callers treat null as
// "not loaded yet" and show no number.
// Rules: no backtick, no triple-equals, ASCII only.

var MoodCtx = createContext(null);

export function MoodProvider(props){
  return createElement(MoodCtx.Provider, { value:props.value || null }, props.children);
}

export function useSharedMood(){
  return useContext(MoodCtx);
}
