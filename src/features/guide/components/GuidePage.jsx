'use client';
import { useState } from 'react';
import Link from 'next/link';
import en from '../content/en';
import ur from '../content/ur';

export default function GuidePage() {
  const [language, setLanguage] = useState('en');
  const t = language === 'ur' ? ur : en;
  return <article className="guide">
    <div className="guide-language" role="group" aria-label="Guide language">
      <button type="button" aria-pressed={language==='en'} onClick={()=>setLanguage('en')}>English</button>
      <button type="button" lang="ur" aria-pressed={language==='ur'} onClick={()=>setLanguage('ur')}>اردو</button>
    </div>
    <div lang={language} dir={language==='ur'?'rtl':'ltr'} className="guide-content">
      <p className="eyebrow">Cut &amp; Out · Rules</p>
      <h1>{t.title}</h1><p className="guide-intro">{t.intro}</p>
      <p className="guide-tagline">{t.tagline}</p>
      <ol className="guide-steps guide-quick">{t.quick.map(([title,description],i)=><li key={i}>
        <span className="guide-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span>
        <div><h2>{title}</h2><p>{description}</p></div>
      </li>)}</ol>
      <section className="guide-example"><h2>{t.example[0]}</h2>
        <div className="guide-symbols" aria-hidden="true" dir="ltr">{['2','4','7'].map((n,i)=><span key={n} className={i===0||i===1?'guide-crossed':''}>{n}</span>)}</div>
        <ul>{t.example.slice(1).map((line,i)=><li key={i}>{line}</li>)}</ul>
      </section>
      <details className="guide-advanced"><summary>{t.advanced}</summary>
        <ol className="guide-steps">{t.steps.map(([title,description],i)=><li key={i}><span className="guide-number" aria-hidden="true">{String(i+1).padStart(2,"0")}</span><div><h2>{title}</h2><p>{description}</p></div></li>)}</ol>
      <div className="guide-notes">{t.notes.map(([title,description])=>
        <section key={title}><h2>{title}</h2><p>{description}</p></section>)}</div></details>
      <Link href="/" className="button button--primary">{t.play}</Link>
    </div>
  </article>;
}
