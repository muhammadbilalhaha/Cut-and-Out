import Link from 'next/link';
const rules = [
  ['01', 'Pick in secret', 'Choose one symbol from the board. Nobody else can see your choice.'],
  ['02', 'Cut carefully', 'Take turns crossing out a symbol. Cut an empty symbol and you stay safe.'],
  ['03', 'Avoid a hit', 'Cut any player’s secret — even your own — and YOU lose a life. Lose your last life and you’re out.'],
];
export default function HowToPlay() {
  return <div className="how-to"><h2>Three steps. One survivor.</h2>
    <div className="rules-grid">{rules.map(([n,title,text]) => <div key={n} className="rule"><span className="rule-no">{n}</span><div><h3>{title}</h3><p>{text}</p></div></div>)}</div>
  <Link className="guide-link" href="/how-to-play">Full instructions · English / اردو →</Link>
  </div>;
}
