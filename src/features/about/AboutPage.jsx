import Card from '../../shared/components/Card';
import Link from 'next/link';
export default function AboutPage() {
  return <div className="about-page">
    <p className="eyebrow">The story behind the game</p>
    <h1>From Bilal’s Register<br/>to the Web.</h1>
    <Card className="origin-card"><p className="origin-quote">Born in the winter sunshine, on Bilal’s register, surrounded by university friends.</p>
      <p>We used to sit in the sun between university classes and play by crossing out numbers and letters in a paper register. The game was simple: keep your secret, cut carefully, and try to be the last friend standing.</p>
      <p>Cut & Out brings that original game back, so friends can share a room and play again, wherever they are.</p>
      <div className="creator"><span className="creator-avatar">MB</span><div><strong>Muhammad Bilal</strong><small>Original game creator</small></div></div>
      <Link href="/" className="button button--primary">Play Cut & Out</Link>
    </Card>
  </div>;
}
