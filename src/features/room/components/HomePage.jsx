import Link from 'next/link';
import RoomForm from './RoomForm';
import HowToPlay from '../../../shared/components/HowToPlay';

const choices = [
  { title: 'Online Multiplayer', detail: 'Play with 2–20 friends', href: '#online-play', icon: 'people', label: 'Create or join a room', primary: true },
  { title: 'Bot Mode', detail: 'Play against bots', href: '/bot', icon: 'bot', label: 'Practice alone' },
  { title: 'Survival Mode', detail: 'Keep your streak alive', href: '/bot?mode=survival', icon: 'survival', label: 'Solo challenge' },
  { title: 'Match History', detail: 'See wins and losses', href: '/history', icon: 'history', label: 'On this device' },
];

function ModeIcon({ type }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === 'people' && <><circle cx="8" cy="7" r="3"/><path d="M2.5 19v-2a5.5 5.5 0 0 1 5.5-5.5h0a5.5 5.5 0 0 1 5.5 5.5v2M16 4.5a3 3 0 0 1 0 5.5M17 12a5 5 0 0 1 4.5 5v2"/></>}
    {type === 'bot' && <><rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 7V3M10 3h4M1.5 12v3M22.5 12v3M8 12h.01M16 12h.01M9 16h6"/></>}
    {type === 'survival' && <path d="m13 2-8 12h6l-1 8 9-13h-6l1-7Z"/>}
    {type === 'history' && <><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 16v-3M12 16V8M16 16v-5M7 18h10"/></>}
  </svg>;
}

function ModeCards() {
  return <nav className="home-mode-grid" aria-label="Game modes">
    {choices.map(({ title, detail, href, icon, label, primary }) => <Link key={title} className={`mode-card${primary ? ' mode-card--primary' : ''}`} href={href} prefetch={false} aria-label={`${title}: ${label}`}>
      <span className="mode-icon"><ModeIcon type={icon}/></span>
      <span className="mode-copy"><strong>{title}</strong><small>{detail}</small></span>
      <span className="mode-arrow" aria-hidden="true">›</span>
    </Link>)}
  </nav>;
}

export default function HomePage() {
  return <div className="home">
    <div className="hero">
      <div className="hero-copy"><span className="hero-kicker">THE REGISTER GAME, REIMAGINED</span><p className="eyebrow"><span className="online-dot"/> Online multiplayer • 2–20 friends</p>
        <h1>One secret.<br/>One <span className="ink-underline">wrong cut.</span><br/>Lose a life.</h1>
        <p className="hero-description">The classic register game, reimagined for your browser. Pick a hidden number or letter, cross out carefully, and be the last survivor.</p>
        <div className="sample-board" aria-hidden="true">{['7','A','9','B','4','K','2','D'].map((x,i)=><span key={x} className={i===2||i===5?'sample-cut':i===4?'sample-secret':''}>{x}</span>)}</div>
        <span className="margin-note">From Bilal’s Register to the Web.</span>
        <ModeCards/>
      </div>
      <section id="online-play" className="home-online-form" aria-label="Online multiplayer setup">
        <RoomForm/>
      </section>
    </div>
    <HowToPlay/>
  </div>;
}
