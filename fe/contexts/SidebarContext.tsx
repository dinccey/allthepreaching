/**
 * Sidebar UI state: expanded vs collapsed rail (desktop) and the
 * mobile drawer. The expanded choice persists in localStorage.
 */
import {
    createContext,
    useContext,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from 'react';
import { useRouter } from 'next/router';

const UI_KEY = 'atp.ui.sidebar';

const uiListeners = new Set<() => void>();

function notifyUiListeners(): void {
    uiListeners.forEach((listener) => listener());
}

function getExpandedSnapshot(): boolean {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(UI_KEY) === 'expanded';
}

function getExpandedServerSnapshot(): boolean {
    return false;
}

function subscribeExpanded(listener: () => void): () => void {
    uiListeners.add(listener);
    return () => {
        uiListeners.delete(listener);
    };
}

interface SidebarState {
    expanded: boolean;
    toggleExpanded: () => void;
    drawerOpen: boolean;
    openDrawer: () => void;
    closeDrawer: () => void;
}

const SidebarContext = createContext<SidebarState>({
    expanded: false,
    toggleExpanded: () => {},
    drawerOpen: false,
    openDrawer: () => {},
    closeDrawer: () => {},
});

export function SidebarProvider({ children }: { children: ReactNode }) {
    const router = useRouter();
    const expanded = useSyncExternalStore(
        subscribeExpanded,
        getExpandedSnapshot,
        getExpandedServerSnapshot,
    );
    const [drawerOpenState, setDrawerOpenState] = useState(false);
    // The drawer is only open while the path it was opened on is still
    // current, so a route change closes it without an effect.
    const [drawerPath, setDrawerPath] = useState<string | null>(null);
    const drawerOpen = drawerOpenState && drawerPath === router.asPath;

    const toggleExpanded = () => {
        const next = !getExpandedSnapshot();
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(UI_KEY, next ? 'expanded' : 'collapsed');
        }
        notifyUiListeners();
    };

    return (
        <SidebarContext.Provider
            value={{
                expanded,
                toggleExpanded,
                drawerOpen,
                openDrawer: () => {
                    setDrawerPath(router.asPath);
                    setDrawerOpenState(true);
                },
                closeDrawer: () => {
                    setDrawerOpenState(false);
                },
            }}
        >
            {children}
        </SidebarContext.Provider>
    );
}

export function useSidebarState(): SidebarState {
    return useContext(SidebarContext);
}