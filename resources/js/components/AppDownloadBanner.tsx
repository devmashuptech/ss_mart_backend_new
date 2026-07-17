import { usePage } from '@inertiajs/react';

interface AppDownloadBannerProps {
    /** "section" = full-width standalone section (default)
     *  "card"    = compact inline block for use inside cards */
    variant?: 'section' | 'card';
}

export default function AppDownloadBanner({ variant = 'section' }: AppDownloadBannerProps) {
    const { settings } = usePage().props as { settings: Record<string, string> };

    const iosLink = settings?.ios_app_link;
    const androidLink = settings?.android_app_link;

    if (settings?.app_download_enabled === '0') return null;
    if (!iosLink && !androidLink) return null;

    const AppleButton = () =>
        iosLink ? (
            <a
                href={iosLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 bg-black text-white px-5 py-3 rounded-xl border border-white/30 hover:bg-gray-800 hover:border-white/60 transition min-w-[160px]"
            >
                <svg className="w-7 h-7 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
                </svg>
                <div className="text-left">
                    <div className="text-xs leading-none opacity-80">Download on the</div>
                    <div className="text-sm font-semibold leading-tight mt-0.5">App Store</div>
                </div>
            </a>
        ) : null;

    const GoogleButton = () =>
        androidLink ? (
            <a
                href={androidLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 bg-black text-white px-5 py-3 rounded-xl border border-white/30 hover:bg-gray-800 hover:border-white/60 transition min-w-[160px]"
            >
                <svg className="w-7 h-7 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3.18 23.76c.3.17.64.22.99.14l.09-.05 9.38-9.38-2.2-2.2-8.26 11.49zM20.49 10.32l-2.56-1.47-2.49 2.49 2.49 2.49 2.58-1.49c.74-.43.74-1.6-.02-2.02zM2.07.59C1.8.88 1.66 1.31 1.66 1.87v20.26c0 .57.14 1 .42 1.29l.07.06 11.36-11.36v-.27L2.14.53l-.07.06zM13.09 8.28l2.83 2.83-2.83 2.83-9.26-9.27 9.26 3.61z" />
                </svg>
                <div className="text-left">
                    <div className="text-xs leading-none opacity-80">Get it on</div>
                    <div className="text-sm font-semibold leading-tight mt-0.5">Google Play</div>
                </div>
            </a>
        ) : null;

    if (variant === 'card') {
        return (
            <div className="mt-6 pt-6 border-t border-border text-center">
                <p className="text-sm font-medium text-foreground mb-3">Get our app for a better experience</p>
                <div className="flex flex-wrap justify-center gap-3">
                    <AppleButton />
                    <GoogleButton />
                </div>
            </div>
        );
    }

    return (
        <section className="py-14 bg-gradient-to-br from-gray-900 to-gray-800 text-white">
            <div className="container mx-auto px-4">
                <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                    <div>
                        <h2 className="text-2xl md:text-3xl font-bold mb-2">Shop on the Go!</h2>
                        <p className="text-gray-300 text-sm md:text-base max-w-md">
                            Download our app for a faster, smoother shopping experience. Get exclusive app-only deals and real-time order tracking.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-4">
                        <AppleButton />
                        <GoogleButton />
                    </div>
                </div>
            </div>
        </section>
    );
}
