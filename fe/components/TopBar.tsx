/**
 * Top bar: sidebar toggle + logo on the left, search in the center,
 * theme toggle on the right. Navigation lives in the sidebar (SidebarNav).
 */
import Link from 'next/link';
import UnifiedSearchBar from './UnifiedSearchBar';
import ThemeToggle from './ThemeToggle';
import { useSidebarState } from '@/contexts/SidebarContext';

export default function TopBar() {
    const { expanded, toggleExpanded, openDrawer } = useSidebarState();

    return (
        <header className="navbar fixed top-0 left-0 right-0 z-40 transition-all duration-300">
            <div className="flex h-14 lg:h-20 items-center gap-2 px-4">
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

                {/* Search: centered on md+; mobile keeps it in the drawer */}
                <div className="hidden md:flex flex-1 justify-center px-4 min-w-0">
                    <div className="w-full max-w-xl">
                        <UnifiedSearchBar compact />
                    </div>
                </div>

                <div className="ml-auto md:ml-0 flex items-center flex-shrink-0">
                    <ThemeToggle />
                </div>
            </div>
        </header>
    );
}