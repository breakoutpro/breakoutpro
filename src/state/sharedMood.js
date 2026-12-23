import { createElement } from "react";
import { useMarketData, MarketDataValue } from "./MarketDataContext.jsx";

// BreakoutPro - src/state/sharedMood.js
// Dec 23: kept as a thin alias of the ONE global store (state/MarketDataContext.jsx), so every
// older screen that calls useSharedMood() reads the exact same object as the header ticker,
// Home, Markets, Options and Admin Share. MarketDataProvider runs the one poller at the app
// root; MoodProvider is only for tests or a screen rendered outside the app shell.
// useSharedMood() returns null outside the provider; callers treat null as "not loaded yet".
// Rules: no backtick, no triple-equals, ASCII only.

export function MoodProvider(props){
  return createElement(MarketDataValue, { value:props.value || null }, props.children);
}

export function useSharedMood(){
  return useMarketData();
}
