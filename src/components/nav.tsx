'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';

const links = [
  { href: '/', label: 'Home' },
  { href: '/projects', label: 'Projects' },
  { href: '/about', label: 'About' },
  { href: '/resume', label: 'Resume' },
];

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <Link href="/" className="wordmark" aria-label="Stefon Kye home">
        <Image className="sk-mark" src="/assets/branding/woven-diagonal.svg" alt="" width={42} height={34} unoptimized />
        <span className="wordmark-name">STEFON KYE</span>
      </Link>
      <button className="menu-toggle" aria-label={open ? 'Close navigation' : 'Open navigation'}
        aria-controls="main-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? <X/> : <Menu/>}
      </button>
      <nav id="main-navigation" className={`nav-dock ${open ? 'nav-open' : ''}`} aria-label="Main navigation">
        {links.map(link => (
          <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined}
            onClick={() => setOpen(false)}>{link.label}</Link>
        ))}
        <Link className="nav-cta" href="/contact" aria-current={path === '/contact' ? 'page' : undefined}
          onClick={() => setOpen(false)}>Let’s talk <ArrowUpRight size={14}/></Link>
      </nav>
    </header>
  );
}
