import Link from 'next/link';
import '../../bot/styles/bot.css';
import RoomForm from './RoomForm';
import HowToPlay from '../../../shared/components/HowToPlay';
export default function HomePage() {
  return <div className="home">
    <div className="hero">
      <div className="hero-copy"><span className="hero-kicker">THE REGISTER GAME, REIMAGINED</span><p className="eyebrow"><span className="online-dot"/> Online multiplayer • 2–20 friends</p>
        <h1>One secret.<br/>One <span className="ink-underline">wrong cut.</span><br/>You’re out.</h1>
        <p className="hero-description">The classic register game, reimagined for your browser. Pick a hidden number or letter, cross out carefully, and be the last survivor.</p>
        <div className="sample-board" aria-hidden="true">{['7','A','9','B','4','K','2','D'].map((x,i)=><span key={x} className={i===2||i===5?'sample-cut':i===4?'sample-secret':''}>{x}</span>)}</div>
        <span className="margin-note">From Bilal’s Register to the Web.</span>
        <div className="bot-home-entry"><Link className="button button--secondary" href="/bot">Play against Bot →</Link><small>Solo play · No room needed</small></div>
      </div>
      <RoomForm/>
    </div>
    <HowToPlay/>
  </div>;
}
