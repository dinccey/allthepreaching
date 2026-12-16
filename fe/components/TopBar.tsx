/**
 * Top bar: sidebar toggle + logo on the left, search in the center,
 * theme toggle on the right. Navigation lives in the sidebar (SidebarNav).
 * On phones the theme toggle moves into the nav drawer (see SidebarNav) and
 * the search icon on the right expands a search field in place of the bar
 * contents while open.
 */
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import UnifiedSearchBar from './UnifiedSearchBar';
import ThemeToggle from './ThemeToggle';
import { useSidebarState } from '@/contexts/SidebarContext';

export default function TopBar() {
    const { expanded, toggleExpanded, openDrawer } = useSidebarState();
    const router = useRouter();
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

    // A submitted search navigates; never leave the field stuck open after it
    useEffect(() => {
        setMobileSearchOpen(false);
    }, [router.asPath]);

    // The inline field only exists below md — drop it when crossing the breakpoint
    useEffect(() => {
        const mq = window.matchMedia('(min-width: 768px)');
        const onChange = () => {
            if (mq.matches) setMobileSearchOpen(false);
        };
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        if (!mobileSearchOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setMobileSearchOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [mobileSearchOpen]);

    return (
        <header className="navbar fixed top-0 left-0 right-0 z-40 transition-all duration-300">
            <div className="flex h-14 lg:h-20 items-center gap-2 px-4">
                {mobileSearchOpen ? (
                    <div className="flex flex-1 items-center gap-1 min-w-0">
                        <button
                            type="button"
                            onClick={() => setMobileSearchOpen(false)}
                            aria-label="Close search"
                            className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-full text-primary transition-colors duration-200 hover:bg-scheme-b-bg/40"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={2}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="h-5 w-5"
                                aria-hidden="true"
                                focusable="false"
                            >
                                <path d="M19 12H5M12 19l-7-7 7-7" />
                            </svg>
                        </button>
                        <UnifiedSearchBar compact autoFocus className="min-w-0 flex-1" />
                    </div>
                ) : (
                    <>
                        {/* Desktop: toggle rail <-> expanded sidebar */}
                        <button
                            type="button"
                            onClick={toggleExpanded}
                            aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
                            aria-expanded={expanded}
                            className="hidden lg:inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-secondary-dark/40 bg-scheme-c-bg/40 text-primary transition-all duration-200 hover:bg-scheme-b-bg/60"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={2}
                                strokeLinecap="round"
                                className="h-5 w-5"
                                aria-hidden="true"
                                focusable="false"
                            >
                                <path d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        {/* Mobile: open the nav drawer */}
                        <button
                            type="button"
                            onClick={openDrawer}
                            aria-label="Open menu"
                            className="lg:hidden inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-secondary-dark/40 bg-scheme-c-bg/40 text-primary transition-all duration-200 hover:bg-scheme-b-bg/60"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={2}
                                strokeLinecap="round"
                                className="h-5 w-5"
                                aria-hidden="true"
                                focusable="false"
                            >
                                <path d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <Link
                            href="/"
                            className="logo-link flex items-center transition-transform duration-200 ease-out"
                            onTouchEnd={(event) =>
                                (event.currentTarget as HTMLAnchorElement).blur()
                            }
                            onTouchCancel={(event) =>
                                (event.currentTarget as HTMLAnchorElement).blur()
                            }
                        >
                            <h1 className="text-xl md:text-2xl font-bold text-scheme-e-heading whitespace-nowrap">
                                <span className="logo-all highlight text-glow">
                                    ALL
                                </span>
                                <span className="logo-mid transition-colors duration-300">
                                    THE
                                </span>
                                <span className="logo-preaching highlight text-glow">
                                    PREACHING
                                </span>
                            </h1>
                        </Link>

                        {/* Search: centered on md+; phones use the search icon */}
                        <div className="hidden md:flex flex-1 justify-center px-4 min-w-0">
                            <div className="w-full max-w-xl">
                                <UnifiedSearchBar compact />
                            </div>
                        </div>

                        <div className="ml-auto md:ml-0 flex items-center flex-shrink-0">
                            {/* Phones: expand the search field in place */}
                            <button
                                type="button"
                                onClick={() => setMobileSearchOpen(true)}
                                aria-label="Search"
                                aria-expanded={mobileSearchOpen}
                                className="md:hidden inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-secondary-dark/40 bg-scheme-c-bg/40 text-primary transition-all duration-200 hover:bg-scheme-b-bg/60"
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={2}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                    focusable="false"
                                >
                                    <circle cx="11" cy="11" r="7" />
                                    <path d="M21 21l-4.35-4.35" />
                                </svg>
                            </button>
                            {/* Theme control lives in the drawer on phones */}
                            <span className="hidden md:inline-flex">
                                <ThemeToggle />
                            </span>
                        </div>
                    </>
                )}
            </div>
        </header>
    );
}