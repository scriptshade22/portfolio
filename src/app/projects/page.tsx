import type { Metadata } from 'next';
import { ProjectCard } from '@/components/project-card';
import { projects } from '@/lib/projects';
export const metadata: Metadata = { title: 'Projects', description: 'Selected software engineering, applied AI, and product work by Stefon Kye.' };
export default function ProjectsPage() { return <div className="page-shell"><section className="subpage"><p className="eyebrow">SELECTED WORK · 2024—26</p><h1>Projects built<br/>with purpose<span className="accent-text">.</span></h1><p className="subpage-lead">A collection of complete products, thoughtful experiments, and the systems behind them. Case studies grow as implementation evidence is reviewed.</p><div className="case-meta"><span>7 PROJECTS</span><span>FULL STACK</span><span>APPLIED AI</span><span>CLOUD SYSTEMS</span></div><div className="project-grid">{projects.map(project => <ProjectCard key={project.slug} project={project}/>)}</div></section></div>; }
