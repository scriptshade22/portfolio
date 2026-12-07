import Link from 'next/link';
import type { Metadata } from 'next';
import { DM_Mono, Manrope } from 'next/font/google';
import './globals.css';
import { Nav } from '@/components/nav';
import { WavyBackground } from '@/components/wavy-background';

const manrope = Manrope({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-manrope', display: 'swap' });
const dmMono = DM_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-dm-mono', display: 'swap' });
export const metadata: Metadata = { metadataBase: new URL('https://stefonkye.tech'), title: { default: 'Stefon Kye — Software Engineer', template: '%s · Stefon Kye' }, description: 'I build complete software products and the systems needed to make them reliable. Full-stack software engineering, applied AI, and cloud infrastructure.', openGraph: { title: 'Stefon Kye — Software Engineer', description: 'Complete software products and reliable systems.', url: 'https://stefonkye.tech', siteName: 'Stefon Kye', type: 'website' }, robots: { index: true, follow: true } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en" data-scroll-behavior="smooth" className={`${manrope.variable} ${dmMono.variable}`}><body><WavyBackground/><Nav/><main>{children}</main><footer className="site-footer"><span>© {new Date().getFullYear()} Stefon Kye</span><Link href="/contact">Contact</Link><span>Built with care and a little curiosity <span className="accent-text">✳</span></span></footer></body></html>; }


