/**
 * Sidebar navigation, YouTube-style: a fixed icon rail on desktop that
 * expands into a labeled sidebar, and a drawer on mobile. Sections:
 * BROWSE / YOU / MORE.
 */
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import config from '@/config';
import { useSidebarState } from '@/contexts/SidebarContext';
import ThemeToggle from './ThemeToggle';

interface NavItem {
    href: string;
    label: string;
    icon: ReactNode;
    external?: boolean;
}

interface NavSection {
    id: string;
    label: string;
    items: NavItem[];
}

const iconProps = {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'h-6 w-6',
    'aria-hidden': true,
    focusable: false,
};

const HomeIcon = (
    <svg {...iconProps}>
        <path d="M3 10.5L12 3l9 7.5" />
        <path d="M5 9.5V21h14V9.5" />
    </svg>
);

const BibleIcon = (
    <svg {...iconProps}>
        <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
        <path d="M4 19a2 2 0 0 1 2-2h13" />
        <path d="M12 7v6M9 10h6" />
    </svg>
);

const VideosIcon = (
    <svg {...iconProps}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M10 9.5l5 2.5-5 2.5z" />
    </svg>
);

const PreachersIcon = (
    <svg {...iconProps}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </svg>
);

const SalvationIcon = (
    <svg {...iconProps}>
        <path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z" />
    </svg>
);

const HistoryIcon = (
    <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 3" />
    </svg>
);

const ExtrasIcon = (
    <svg {...iconProps}>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
);

const ExternalIcon = (
    <svg {...iconProps}>
        <path d="M14 5h5v5" />
        <path d="M19 5l-8 8" />
        <path d="M19 14v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
    </svg>
);

const NAV_SECTIONS: NavSection[] = [
    {
        id: 'browse',
        label: 'Browse',
        items: [
            { href: '/', label: 'Home', icon: HomeIcon },
            { href: '/bible', label: 'Bible', icon: BibleIcon },
            { href: '/videos', label: 'Videos', icon: VideosIcon },
            { href: '/preachers', label: 'Preachers', icon: PreachersIcon },
            {
                href: config.site.salvationVideoPath,
                label: 'Salvation',
                icon: SalvationIcon,
            },
        ],
    },
    {
        id: 'you',
        label: 'You',
        items: [{ href: '/history', label: 'History', icon: HistoryIcon }],
    },
    {
        id: 'more',
        label: 'More',
        items: [
            { href: '/#extras', label: 'Extras', icon: ExtrasIcon },
            {
                href: 'https://www.godresource.com',
                label: 'GodResource',
                icon: ExternalIcon,
                external: true,
            },
        ],
    },
];

function isActiveHref(href: string, pathname: string, asPath: string): boolean {
    if (href.startsWith('http')) return false;
    if (href === '/') return pathname === '/';
    if (href.startsWith('/#')) {
        return pathname === '/' && asPath.startsWith(href);
    }
    return (
        asPath === href ||
        asPath.startsWith(`${href}?`) ||
        pathname.startsWith(href)
    );
}

function NavLinks({
    expanded,
    onNavigate,
}: {
    expanded: boolean;
    onNavigate?: () => void;
}) {
    const router = useRouter();

    return (
        <nav className="flex flex-col gap-1" aria-label="Main">
            {NAV_SECTIONS.map((section) => (
                <div key={section.id} className="mb-2 last:mb-0">
                    {expanded && (
                        <p className="px-3 pb-1 pt-3 text-xs font-bold uppercase tracking-wider text-scheme-e-text/50 first:pt-0">
                            {section.label}
                        </p>
                    )}
                    {!expanded && <div className="my-2 border-t border-primary/10" />}
                    <ul className="space-y-0.5">
                        {section.items.map((item) => {
                            const isActive = isActiveHref(
                                item.href,
                                router.pathname,
                                router.asPath,
                            );
                            const activeClass = isActive
                                ? 'text-primary'
                                : 'text-scheme-e-text/80 hover:text-primary hover:bg-scheme-b-bg/40';
                            const linkInner = (
                                <>
                                    <span className="flex-shrink-0">
                                        {item.icon}
                                    </span>
                                    {expanded && (
                                        <span className="truncate">
                                            {item.label}
                                        </span>
                                    )}
                                </>
                            );
                            const baseClass = `flex items-center gap-3 rounded-md px-3 py-2.5 text-base font-medium transition-colors ${activeClass} ${
                                expanded ? '' : 'justify-center px-0'
                            }`;
                            if (item.external) {
                                return (
                                    <li key={item.href}>
                                        <a
                                            href={item.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={baseClass}
                                            title={item.label}
                                            aria-label={
                                                expanded
                                                    ? undefined
                                                    : `${item.label} (opens in a new tab)`
                                            }
                                            onClick={onNavigate}
                                        >
                                            {linkInner}
                                        </a>
                                    </li>
                                );
                            }
                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        className={baseClass}
                                        title={expanded ? undefined : item.label}
                                        aria-label={
                                            expanded ? undefined : item.label
                                        }
                                        onClick={onNavigate}
                                    >
                                        {linkInner}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ))}
        </nav>
    );
}

export default function SidebarNav() {
    const { expanded, drawerOpen, closeDrawer } = useSidebarState();
    const [drawerMounted, setDrawerMounted] = useState(drawerOpen);
    const [drawerVisible, setDrawerVisible] = useState(drawerOpen);
    const closeRef = useRef<HTMLButtonElement>(null);

    // Keep the drawer mounted through its exit transition. Enter is a
    // keyframe animation (plays on mount, no prior paint needed); exit is a
    // transform transition played while still mounted, then unmount.
    useEffect(() => {
        if (drawerOpen) {
            setDrawerMounted(true);
            setDrawerVisible(true);
            return;
        }
        setDrawerVisible(false);
        const timer = window.setTimeout(() => setDrawerMounted(false), 220);
        return () => window.clearTimeout(timer);
    }, [drawerOpen]);

    // Move focus into the dialog when it opens
    useEffect(() => {
        if (drawerMounted && drawerVisible) closeRef.current?.focus();
    }, [drawerMounted, drawerVisible]);

    // Close the mobile drawer on Escape (route-change closing is handled
    // in SidebarContext by comparing the path the drawer was opened on)
    useEffect(() => {
        if (!drawerOpen) return;
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') closeDrawer();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [drawerOpen, closeDrawer]);

    return (
        <>
            {/* Desktop rail / sidebar */}
            <aside
                className={`hidden lg:flex fixed left-0 top-14 lg:top-20 bottom-0 z-30 flex-col overflow-y-auto border-r border-primary/10 bg-scheme-e-bg/95 py-4 transition-[width] duration-150 ${
                    expanded ? 'w-60 px-3' : 'w-16 px-2'
                }`}
                aria-label="Sidebar"
            >
                <NavLinks expanded={expanded} />
            </aside>

            {/* Mobile drawer */}
            {drawerMounted && (
                <div className="lg:hidden fixed inset-0 z-[60]">
                    <button
                        type="button"
                        className={`absolute inset-0 bg-black/60 ${
                            drawerVisible
                                ? 'opacity-100 motion-safe:animate-[atp-fade-in_200ms_ease-out]'
                                : 'opacity-0 transition-opacity duration-200 ease-out motion-reduce:transition-none'
                        }`}
                        aria-label="Close menu"
                        onClick={closeDrawer}
                    />
                    <div
                        className={`absolute left-0 top-0 bottom-0 w-72 flex flex-col bg-scheme-e-bg p-4 shadow-2xl ${
                            drawerVisible
                                ? 'translate-x-0 motion-safe:animate-[atp-drawer-in_200ms_ease-out]'
                                : '-translate-x-full transition-transform duration-200 ease-out motion-reduce:transition-none'
                        }`}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Menu"
                    >
                        <div className="mb-2 flex justify-end shrink-0">
                            <button
                                ref={closeRef}
                                type="button"
                                onClick={closeDrawer}
                                aria-label="Close menu"
                                className="rounded-full p-2 text-scheme-e-text/70 transition-colors hover:bg-scheme-b-bg/60 hover:text-primary"
                            >
                                <svg
                                    {...iconProps}
                                    className="h-5 w-5"
                                >
                                    <path d="M6 6l12 12M18 6L6 18" />
                                </svg>
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto">
                            <NavLinks expanded onNavigate={closeDrawer} />
                        </div>
                        {/* Theme control lives at the bottom of the menu */}
                        <div className="shrink-0 mt-3 border-t border-secondary-dark/30 pt-3 flex items-center justify-between">
                            <span className="text-sm font-medium text-scheme-e-text/70">Theme</span>
                            <ThemeToggle />
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}