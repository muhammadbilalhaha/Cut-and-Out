import Link from 'next/link';
import Brand from './Brand';
import ThemeToggle from './ThemeToggle';
import SoundToggle from '../sound/SoundToggle';

export default function Header() {
  return <header className="site-header">
    <Brand/>
    <nav aria-label="Main navigation">
      <Link href="/">Play</Link><Link href="/how-to-play">How to Play</Link><Link href="/about">About</Link>
    </nav>
    <div className="site-preferences"><SoundToggle/><ThemeToggle/></div>
  </header>;
}
