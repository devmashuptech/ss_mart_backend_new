import { createInertiaApp, router } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { StrictMode, ComponentType, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import ReactGA from 'react-ga4';
import '../css/app.css';
import { initializeTheme } from './hooks/use-appearance';
import { Toaster } from '@/components/ui/sonner';
import { CartProvider } from '@/contexts/CartContext';
import NotificationProvider from '@/components/NotificationProvider';
import { PageProps } from '@inertiajs/core';

const appName = import.meta.env.VITE_APP_NAME || 'Raintech';

// Wrapper component to provide cart context with initial count from page props
const AppWrapper: ComponentType<{ Component: ComponentType; props: PageProps }> = ({ Component, props }) => {
    const initialCartCount = (props as any).cartCount ?? 0;

    // Signal the page loader to begin its fade-out now that React has rendered
    useEffect(() => {
        if (typeof (window as any).__hidePageLoader === 'function') {
            (window as any).__hidePageLoader();
        }
    }, []);

    return (
        <CartProvider initialCount={initialCartCount}>
            <NotificationProvider>
                <Component {...props} />
                <Toaster position="bottom-center" richColors />
            </NotificationProvider>
        </CartProvider>
    );
};

createInertiaApp({
    title: (title) => {
        const siteTitle = (window as any).Laravel?.settings?.site_title || appName;
        return title ? `${title} - ${siteTitle}` : siteTitle;
    },
    resolve: (name) =>
        resolvePageComponent(
            `./pages/${name}.tsx`,
            import.meta.glob('./pages/**/*.tsx'),
        ),
    setup({ el, App, props }) {
        // Store settings globally for title callback
        (window as any).Laravel = {
            settings: (props.initialPage.props as any).settings
        };

        // Initialize GA4 if a Measurement ID is present (storefront only — admin never has __gaId)
        const gaId: string = (window as any).__gaId || '';
        if (gaId) {
            ReactGA.initialize(gaId, { gaOptions: { send_page_view: false } });
            // Send first pageview for the initial load
            ReactGA.send({ hitType: 'pageview', page: window.location.pathname + window.location.search });

            // Track subsequent SPA navigations
            router.on('navigate', (event) => {
                const url = new URL((event as any).detail?.page?.url ?? window.location.href, window.location.origin);
                ReactGA.send({ hitType: 'pageview', page: url.pathname + url.search });
            });
        }

        const root = createRoot(el);

        root.render(
            <StrictMode>
                <App {...props}>
                    {({ Component, props: pageProps }) => (
                        <AppWrapper Component={Component} props={pageProps} />
                    )}
                </App>
            </StrictMode>,
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();

// ── Navigation loader ─────────────────────────────────────────────────────────
interface NavLoaderConfig {
    type: 'spinner' | 'dots' | 'bar' | 'logo_pulse';
    bg: string;
    accent: string;
    showLogo: boolean;
    logoUrl: string;
    text: string;
    fadeDuration: number;
}

let _navLoader: HTMLDivElement | null = null;
let _navLoaderTimer: ReturnType<typeof setTimeout> | null = null;

function getLoaderConfig(): NavLoaderConfig | null {
    return (window as any).__loaderConfig ?? null;
}

function buildNavLoaderEl(cfg: NavLoaderConfig): HTMLDivElement {
    const el = document.createElement('div');
    el.setAttribute('role', 'presentation');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background-color:${cfg.bg};opacity:0;transition:opacity ${cfg.fadeDuration}ms ease`;

    if (cfg.showLogo && cfg.logoUrl) {
        const img = document.createElement('img');
        img.src = cfg.logoUrl;
        img.alt = '';
        img.style.cssText = 'height:60px;width:auto;object-fit:contain;max-width:200px';
        if (cfg.type === 'logo_pulse') img.className = 'pl-logo-pulse';
        el.appendChild(img);
    }

    const showSpinner = cfg.type === 'spinner' || (cfg.type === 'logo_pulse' && !(cfg.showLogo && cfg.logoUrl));
    if (showSpinner) {
        const wrap = document.createElement('div');
        wrap.className = 'pl-spinner-wrap';
        wrap.innerHTML = '<div class="pl-spinner-track"></div><div class="pl-spinner"></div>';
        el.appendChild(wrap);
    } else if (cfg.type === 'dots') {
        const dots = document.createElement('div');
        dots.className = 'pl-dots';
        dots.innerHTML = '<div class="pl-dot"></div><div class="pl-dot"></div><div class="pl-dot"></div>';
        el.appendChild(dots);
    } else if (cfg.type === 'bar') {
        const track = document.createElement('div');
        track.className = 'pl-bar-track';
        track.innerHTML = '<div class="pl-bar-bg"></div><div class="pl-bar-fill"></div>';
        el.appendChild(track);
    }

    if (cfg.text) {
        const p = document.createElement('p');
        p.className = 'pl-text';
        p.textContent = cfg.text;
        el.appendChild(p);
    }

    return el;
}

function showNavLoader(): void {
    if (_navLoader) return;
    const cfg = getLoaderConfig();
    if (!cfg) return;
    _navLoader = buildNavLoaderEl(cfg);
    document.body.appendChild(_navLoader);
    _navLoader.offsetHeight; // force reflow so transition fires
    _navLoader.style.opacity = '1';
}

function hideNavLoader(): void {
    if (_navLoaderTimer) { clearTimeout(_navLoaderTimer); _navLoaderTimer = null; }
    if (!_navLoader) return;
    const el = _navLoader;
    const fade = getLoaderConfig()?.fadeDuration ?? 400;
    _navLoader = null;
    el.style.opacity = '0';
    setTimeout(() => el.parentNode?.removeChild(el), fade);
}

router.on('start', (event) => {
    const rawUrl = (event as any).detail?.visit?.url;
    const pathname = rawUrl instanceof URL
        ? rawUrl.pathname
        : typeof rawUrl === 'string'
            ? new URL(rawUrl, window.location.origin).pathname
            : window.location.pathname;
    // Skip admin routes
    if (pathname.startsWith('/admin')) return;
    if (!getLoaderConfig()) return;
    // 150 ms grace period — don't flash the loader for instant navigations
    _navLoaderTimer = setTimeout(showNavLoader, 150);
});

router.on('finish', () => hideNavLoader());
