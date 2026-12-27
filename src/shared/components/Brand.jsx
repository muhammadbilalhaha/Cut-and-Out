import Link from 'next/link';
export default function Brand() {
  return <Link href="/" className="brand"><span className="brand-mark">
    <svg viewBox="0 0 32 32" width="27" height="27" fill="none" aria-hidden="true"><rect x="6" y="4" width="20" height="24" rx="4" stroke="currentColor" strokeWidth="1.8"/><path d="M11 10h10M11 16h10M11 22h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".55"/><path d="m9 23 15-14" stroke="#f5b77f" strokeWidth="2.8" strokeLinecap="round"/></svg>
  </span><span>Cut <i>&amp;</i> Out</span></Link>;
}
