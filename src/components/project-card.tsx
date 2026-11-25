import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { Project } from '@/lib/projects';
import { SpotlightGlassCard } from './spotlight-glass-card';
export function ProjectCard({ project, featured = false }: { project: Project; featured?: boolean }) {
  return <Link href={`/projects/${project.slug}`} className={`project-link ${featured ? 'project-featured' : ''}`}><SpotlightGlassCard className="project-card"><div className="project-card-top"><span className="project-index" style={{ color: project.accent }}>✳</span><span className="project-status">{project.status}</span></div><div><p className="eyebrow">{project.category}</p><h3>{project.name}</h3><p className="muted">{project.description}</p></div><div className="project-card-bottom"><div className="tag-list">{project.stack.slice(0, 3).map(tag => <span key={tag}>{tag}</span>)}</div><span className="circle-arrow"><ArrowUpRight size={17}/></span></div></SpotlightGlassCard></Link>;
}
