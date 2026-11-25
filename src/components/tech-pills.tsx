'use client';
import { motion, useReducedMotion } from 'motion/react';
import { Braces, Cloud, Database, Layers, Sparkles } from 'lucide-react';
import { SiGithub } from '@icons-pack/react-simple-icons';
const items = [{ label: 'TypeScript', icon: Braces }, { label: 'Applied AI', icon: Sparkles }, { label: 'Cloud systems', icon: Cloud }, { label: 'Full stack', icon: Layers }, { label: 'Data systems', icon: Database }, { label: 'Open source', icon: SiGithub }];
export function TechPills() {
  const reduce = useReducedMotion();
  return <div className="pill-field" role="list" aria-label="Engineering focus areas">{items.map(({ label, icon: Icon }, i) => <motion.div key={label} role="listitem" className={`tech-pill pill-${i + 1}`} initial={reduce ? false : { opacity: 0, y: -28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : .7, delay: reduce ? 0 : .35 + i * .11 }}><Icon size={15} aria-hidden="true" />{label}</motion.div>)}</div>;
}

