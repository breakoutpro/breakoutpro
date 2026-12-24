import ProHomeTerminal from "./ProHomeTerminal";

// BreakoutPro - EquityHomeDesktop.jsx
// Thin wrapper: Desktop uses the shared Market Intelligence Home (same theme, same
// features as Laptop/Desktop/Tablet). All logic lives in ProHomeTerminal.jsx.
// Rules: no backtick, no triple-equals, ASCII.

export default function EquityHomeDesktop(props){
  return <ProHomeTerminal variant="desktop" news={props.news} setTab={props.setTab} onScalp={props.onScalp} onStock={props.onStock} onOptions={props.onOptions} user={props.user} onLogin={props.onLogin} isPrem={props.isPrem} isAdmin={props.isAdmin}/>;
}
