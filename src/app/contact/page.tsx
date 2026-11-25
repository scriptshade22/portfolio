import type { Metadata } from 'next';
import { Mail } from 'lucide-react';
export const metadata: Metadata = { title: 'Contact', description: 'Get in touch with Stefon Kye.' };
export default function ContactPage() { return <div className="page-shell"><section className="subpage"><p className="eyebrow">CONTACT</p><h1>Let’s talk<br/>through it<span className="accent-text">.</span></h1><p className="subpage-lead">Have a thoughtful product challenge or want to compare notes on engineering? I’d be glad to hear from you.</p><div className="contact-card glass-card"><Mail size={20} className="accent-text"/><h2>Start a conversation</h2><p>Direct contact details will be added when confirmed.</p><span className="status-note">CONTACT ADDRESS PENDING</span></div></section></div>; }

