import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { AureyPreview } from '@/components/aurey-preview';
import previewStyles from '@/components/aurey-preview.module.css';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react';
import { SkillsShowcase } from '@/components/skills-showcase';
import { SpotlightGlassCard } from '@/components/spotlight-glass-card';
import { ProjectCard } from '@/components/project-card';
import { findProject, projects } from '@/lib/projects';

const selectedProjects = ['shadow-work-engine', 'solana-copy-bot', 'whispering-woods-books'].map(slug => {
  const project = findProject(slug);
  if (!project) throw new Error(`Unknown homepage project: ${slug}`);
  return project;
});

function AureyShowcase() {
  const poster = '/assets/projects/aurey/images/showcase-poster.jpg';
  const video = '/assets/projects/aurey/videos/showcase-loop.mp4';
  const available = (asset: string) => existsSync(join(process.cwd(), 'public', asset));
  const hasPoster = available(poster);

  return (
    <SpotlightGlassCard className={hasPoster ? `aurey-visual ${previewStyles.frame}` : 'aurey-visual'}>
      <div className="visual-top">
        <span className="tiny-dot" /> AUREY / PROJECT PREVIEW
        {!hasPoster && <span className="visual-live">SCREENSHOT PLACEHOLDER</span>}
      </div>
      {hasPoster ? (
        <AureyPreview poster={poster} loop={available(video) ? video : null} />
      ) : (
        <div className="project-image-placeholder">
          <span className="placeholder-cross">✳</span>
          <span>PRODUCT SCREENSHOT<br />WILL APPEAR HERE</span>
          <i>1600 × 1000</i>
        </div>
      )}
      <div className="visual-caption">A considered space to think out loud.</div>
    </SpotlightGlassCard>
  );
}

export default function Home(){const featured=projects[0];return <div className="page-shell"><section className="hero section-wrap"><div className="hero-copy"><p className="eyebrow intro-line"><span className="status-dot"/> FULL-STACK ENGINEER · APPLIED AI</p><h1>STEFON<br/><span>KYE<span className="accent-text">.</span></span></h1><p className="hero-role">Full-Stack Software Engineering <i>·</i> Applied AI <i>·</i> Cloud Infrastructure</p><p className="hero-statement">I build complete software products and the systems needed to make them reliable.</p><div className="hero-actions"><Link className="button button-primary" href="/projects">Explore my work <ArrowRight size={16}/></Link><Link className="button button-quiet" href="/contact">Get in touch <ArrowUpRight size={15}/></Link></div></div><div className="hero-art" aria-label="Portrait of Stefon Kye with animated orbital accents"><div className="orbit-track orbit-track-a"><span className="orbit-particle"/><span className="orbit-accent accent-diamond"/></div><div className="orbit-track orbit-track-b"><span className="orbit-particle particle-b"/><span className="orbit-accent accent-cross">＋</span></div><div className="orbit-track orbit-track-c"><span className="orbit-accent accent-diamond accent-diamond-b"/></div><div className="portrait-image-wrap"><Image src="/assets/portraits/stefon-kye-portrait.png" alt="Stefon Kye" fill priority sizes="(max-width: 620px) 210px, 340px" className="portrait-image"/></div></div><div className="hero-index"><span>01 / 04</span><span className="index-rule"/><span>Independent builder</span></div><a className="scroll-cue" href="#skills" aria-label="Scroll to skills"><ArrowDown size={16}/></a></section>
<SkillsShowcase group="foundation"/>
<section className="section-wrap work-preview skills-editorial"><div className="section-heading"><div><p className="eyebrow">A PRACTICE BUILT ACROSS LAYERS</p><h2>Different problems.<br/>Same care for the details.</h2></div><p className="muted heading-aside">From designing clear interfaces to shaping AI behavior and operating production systems, every layer deserves the same engineering care.</p></div></section>
<section className="section-wrap featured-section" id="featured"><div className="section-heading"><div><p className="eyebrow">03 — SELECTED WORK</p><h2>Built with intention.</h2></div></div><div className="featured-grid"><div className="featured-intro"><p className="eyebrow accent-text">FLAGSHIP PROJECT</p><h3>Aurey<span className="accent-text">.</span>app</h3><p className="muted">A reflective AI companion, engineered with personality, continuity, and careful release practices at its core.</p><div className="tag-list">{featured.stack.map(x=><span key={x}>{x}</span>)}</div><Link className="text-link" href="/projects/aurey">Explore the case study <ArrowRight size={15}/></Link></div><AureyShowcase/></div></section>
<section className="section-wrap work-preview">
  <header className="section-heading selected-projects-heading">
    <div>
      <p className="eyebrow">MORE IN THE WORKS</p>
      <h2>Selected projects<span className="accent-text">.</span></h2>
    </div>
    <p className="muted heading-aside">A growing collection of creative products, practical applications, and experimental systems.</p>
    <Link className="text-link" href="/projects">All projects <ArrowUpRight size={15}/></Link>
  </header>
  <div className="project-grid">{selectedProjects.map(project=><ProjectCard key={project.slug} project={project}/>)}</div></section>
<SkillsShowcase group="systems"/>
<section className="section-wrap proof-section"><div className="proof-label"><span className="github-glyph">GH</span><span>ENGINEERING, IN THE OPEN</span></div><SpotlightGlassCard className="github-card"><div><p className="eyebrow">GITHUB CONTRIBUTIONS</p><h2>Consistent progress,<br/>one commit at a time.</h2><p className="muted">Live activity will appear here when the public GitHub account is confirmed.</p></div><div className="contribution-placeholder" role="img" aria-label="GitHub contributions placeholder. Live data unavailable"><span>GitHub activity</span><div className="contribution-grid">{Array.from({length:70},(_,i)=><i key={i} style={{opacity:.14+((i*17)%5)*.12}}/>)}</div><small>Connect GitHub to load live contributions</small></div></SpotlightGlassCard></section><section className="section-wrap close-section"><p className="eyebrow">HAVE A GOOD PROBLEM?</p><h2>Let’s make something<br/><span className="accent-text">work beautifully.</span></h2><Link href="/contact" className="button button-primary">Start a conversation <ArrowUpRight size={16}/></Link></section></div>;}
