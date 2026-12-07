'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  Braces, BrainCircuit, Cloud, FileJson2, KeyRound, Layers3, Network,
  Radio, Server, ShieldCheck, Sparkles, Terminal, Workflow,
} from 'lucide-react';
import {
  SiCloudflare, SiCss, SiFastapi, SiFramer, SiGit, SiGithub,
  SiGithubactions, SiHtml5, SiJavascript, SiLinux, SiMongodb,
  SiNextdotjs, SiNginx, SiPython, SiReact, SiTailwindcss,
  SiTypescript, SiVercel,
} from '@icons-pack/react-simple-icons';

const groups = [
  {
    title: 'Frontend',
    note: 'Interfaces that feel clear and considered.',
    items: [
      ['React', SiReact], ['Next.js', SiNextdotjs], ['TypeScript', SiTypescript],
      ['JavaScript', SiJavascript], ['Tailwind CSS', SiTailwindcss], ['HTML5', SiHtml5],
      ['CSS3', SiCss], ['Responsive UI', Braces], ['Framer Motion', SiFramer],
      ['Progressive Web Apps (PWA)', Layers3], ['Accessibility', ShieldCheck],
      ['Frontend Testing', ShieldCheck],
    ],
  },
  {
    title: 'Backend',
    note: 'Reliable services and thoughtful APIs.',
    items: [
      ['Python', SiPython], ['FastAPI', SiFastapi], ['REST APIs', Network],
      ['MongoDB', SiMongodb], ['Authentication', KeyRound], ['SSE / Streaming', Radio],
      ['Validation', ShieldCheck], ['JSON', FileJson2],
      ['JWT Authentication', KeyRound], ['Session Management', Radio],
    ],
  },
  {
    title: 'AI / ML',
    note: 'Product behavior shaped through iteration.',
    items: [
      ['LiteLLM', BrainCircuit], ['RAG', Layers3], ['Prompt design', Sparkles],
      ['Prompt evaluation', ShieldCheck], ['Conversational memory', BrainCircuit],
      ['LLM orchestration', Workflow], ['Semantic search', Network],
      ['Embeddings', Braces], ['Reflection systems', Sparkles], ['Behavior testing', ShieldCheck],
    ],
  },
  {
    title: 'Cloud / DevOps',
    note: 'The systems that keep products dependable.',
    items: [
      ['Oracle Cloud', Cloud], ['ARM64 Linux', SiLinux], ['GitHub Actions', SiGithubactions],
      ['CI / CD', Workflow], ['Versioned releases', Layers3], ['Vercel', SiVercel],
      ['Cloudflare', SiCloudflare], ['Nginx', SiNginx], ['systemd', Server],
      ['TLS / HTTPS', ShieldCheck], ['Deploy keys', KeyRound], ['Health checks', ShieldCheck],
      ['Rollback planning', Workflow], ['WSL Ubuntu', Terminal], ['PowerShell', Terminal],
      ['macOS Terminal', Terminal], ['Git', SiGit], ['GitHub', SiGithub],
    ],
  },
] as const;
type SkillGroup = (typeof groups)[number];

function SkillCard({ group, groupIndex }: { group: SkillGroup; groupIndex: number }) {
  const cardRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);
  const reduceMotion = useReducedMotion();
  const pileRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const card = cardRef.current;
    if (!card || active || reduceMotion) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
        observer.disconnect();
        setActive(true);
      }
    }, { threshold: 0.25 });
    observer.observe(card);
    return () => observer.disconnect();
  }, [active, reduceMotion]);
  useEffect(() => {
    const bay = pileRef.current;
    if (!bay) return;

    const updateScale = () => {
      const width = bay.getBoundingClientRect().width;
      const height = bay.getBoundingClientRect().height;
      if (width <= 0 || height <= 0) return;

      const styles = getComputedStyle(bay);
      const referenceWidth = Number.parseFloat(styles.getPropertyValue('--skill-scale-reference-width'));
      const referenceHeight = Number.parseFloat(styles.getPropertyValue('--skill-scale-reference-height'));
      if (!referenceWidth || !referenceHeight) return;

      const boundaryInset = Number.parseFloat(styles.getPropertyValue('--skill-scale-boundary-inset')) || 0;
      const capacityFill = Number.parseFloat(styles.getPropertyValue('--skill-capacity-fill')) || 0.78;
      const matchingBays = [...document.querySelectorAll<HTMLElement>('.skills-unified .skill-pile')]
        .filter((candidate) => {
          const rect = candidate.getBoundingClientRect();
          return Math.abs(rect.width - width) < 0.5 && Math.abs(rect.height - height) < 0.5;
        });
      if (!matchingBays.length) return;

      // Measure one shared geometry group at preferred size, then apply one
      // scale to every card in that group. This avoids per-card observer order
      // and already-scaled font rounding producing slightly different sizes.
      matchingBays.forEach((candidate) => candidate.style.setProperty('--skill-pill-scale', '1'));
      const measuredPills = matchingBays.map((candidate) =>
        [...candidate.querySelectorAll<HTMLElement>('.skill-pill')].map((pill) => ({
          width: Number.parseFloat(getComputedStyle(pill).width),
          height: Number.parseFloat(getComputedStyle(pill).height),
        })),
      );
      const groupWidth = Math.min(...matchingBays.map((candidate) => candidate.getBoundingClientRect().width));
      const groupHeight = Math.min(...matchingBays.map((candidate) => candidate.getBoundingClientRect().height));
      const usableWidth = Math.max(1, groupWidth - boundaryInset * 2);
      const usableHeight = Math.max(1, groupHeight - boundaryInset * 2);
      const largestPillWidth = Math.max(0, ...measuredPills.flatMap((inventory) => inventory.map((pill) => pill.width)));
      const largestPillHeight = Math.max(0, ...measuredPills.flatMap((inventory) => inventory.map((pill) => pill.height)));
      const largestInventoryArea = Math.max(0, ...measuredPills.map((inventory) =>
        inventory.reduce((area, pill) => area
          + Math.PI * pill.height * pill.height / 4
          + Math.max(0, pill.width - pill.height) * pill.height, 0),
      ));
      const areaScale = largestInventoryArea
        ? Math.sqrt((usableWidth * usableHeight * capacityFill) / largestInventoryArea)
        : 1;
      const scale = Math.min(
        1,
        usableWidth / Math.max(1, referenceWidth - boundaryInset * 2),
        usableHeight / Math.max(1, referenceHeight - boundaryInset * 2),
        largestPillWidth ? usableWidth / largestPillWidth : 1,
        largestPillHeight ? usableHeight / largestPillHeight : 1,
        areaScale,
      );
      const next = scale.toFixed(4);
      for (const candidate of matchingBays) {
        const current = Number.parseFloat(candidate.style.getPropertyValue('--skill-pill-scale'));
        if (!Number.isFinite(current) || Math.abs(current - Number(next)) >= 0.00005) {
          candidate.style.setProperty('--skill-pill-scale', next);
        }
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(bay);
    return () => observer.disconnect();
  }, [group.items.length]);

  const handleCardPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--skill-spot-x', `${event.clientX - bounds.left}px`);
    event.currentTarget.style.setProperty('--skill-spot-y', `${event.clientY - bounds.top}px`);
  };

  useEffect(() => {
    const bay = pileRef.current;
    if ((!active && !reduceMotion) || !bay) return;
    const elements = pillRefs.current.filter((el): el is HTMLSpanElement => el !== null);
    let disposed = false;
    let stop: (() => void) | undefined;
    void import('./skill-pill-world').then(({ startPillWorld }) => {
      if (!disposed) stop = startPillWorld(bay, elements, groupIndex, !!reduceMotion);
    });
    return () => {
      disposed = true;
      stop?.();
    };
  }, [active, groupIndex, reduceMotion]);

  return (
    <article ref={cardRef} onPointerMove={handleCardPointerMove} className={'skill-card skill-card-' + (groupIndex + 1)}>
      <div className="skill-card-head">
        <span className="skill-number">0{groupIndex + 1}</span>
        <h3>{group.title}</h3>
      </div>
      <p className="skill-note">{group.note}</p>
      <div ref={pileRef} className="skill-pile" role="list" aria-label={`${group.title} tools`}>
        {group.items.map(([label, Icon], index) => (
          <span
            key={label}
            ref={(element) => { pillRefs.current[index] = element; }}
            role="listitem"
            tabIndex={0}
            className={`skill-pill skill-pill-${index % 6}`}
            style={{ visibility: 'hidden' }}
          >
            <Icon size={15} aria-hidden="true" />
            <span>{label}</span>
          </span>
        ))}
      </div>
      <div className="skill-glass-floor" aria-hidden="true" />
    </article>
  );
}

export function SkillsShowcase() {
  return (
    <section
      id="skills"
      className="skills-section skills-unified"
      aria-label="Frontend, backend, AI, and cloud skills"
    >
      <div className="skills-heading">
        <div>
          <p className="eyebrow">02 — TOOLS &amp; PRACTICE</p>
          <h2>The pieces behind<br />the product<span className="accent-text">.</span></h2>
        </div>
        <p className="muted">A practical toolkit across interfaces, services, applied AI, and the infrastructure that brings them together.</p>
      </div>
      <div className="skills-grid">
        {groups.map((group, groupIndex) => (
          <SkillCard key={group.title} group={group} groupIndex={groupIndex} />
        ))}
      </div>
    </section>
  );
}
