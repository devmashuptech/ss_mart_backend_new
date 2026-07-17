import { Link, usePage } from '@inertiajs/react';
import { useRef, useEffect } from 'react';
import WhatsAppFab from './WhatsAppFab';
import CookieConsent from './CookieConsent';
import RedirectPopup from './RedirectPopup';
import ChatBot from './ChatBot';
import { Facebook, Instagram, Youtube } from 'lucide-react';
import { useLayoutSettings } from '@/lib/layout';

export default function Footer() {
    const { settings, nav_pages } = usePage().props as {
        settings: Record<string, string>;
        nav_pages?: { id: number; title: string; slug: string; show_in_header: boolean; show_in_footer: boolean }[];
    };
    const footerNavPages = (nav_pages ?? []).filter(p => p.show_in_footer);
    const { containerClass } = useLayoutSettings();
    const customHtmlRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = customHtmlRef.current;
        if (!el || !settings.footer_custom_html) return;

        // Attach Shadow DOM for complete CSS isolation (prevents body/global styles leaking to parent page)
        const shadow = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
        shadow.innerHTML = settings.footer_custom_html;

        // shadow.getElementById shim — inline scripts use document.getElementById which searches the
        // main document, not the shadow root. Prepend a shim so lookups find elements inside the shadow.
        const shim = `(function(){
  var host=document.querySelector('[data-footer-shadow]');
  if(!host||!host.shadowRoot)return;
  var sr=host.shadowRoot;
  var orig=document.getElementById.bind(document);
  document.getElementById=function(id){return sr.getElementById(id)||orig(id);};
})();`;

        // Re-create <script> tags so the browser executes them (innerHTML does not run scripts)
        shadow.querySelectorAll('script').forEach((oldScript) => {
            const newScript = document.createElement('script');
            Array.from(oldScript.attributes).forEach(attr =>
                newScript.setAttribute(attr.name, attr.value)
            );
            newScript.textContent = shim + (oldScript.textContent ?? '');
            oldScript.parentNode?.replaceChild(newScript, oldScript);
        });
    }, [settings.footer_custom_html]);

    return (
        <>
            <footer className="bg-sidebar text-sidebar-foreground">
                <div className={`${containerClass} py-12`}>
                    <div className={`grid grid-cols-1 gap-8 ${(settings.footer_custom_html ? 1 : 0) + (footerNavPages.length > 0 ? 1 : 0) === 2
                        ? 'md:grid-cols-3 lg:grid-cols-6'
                        : (settings.footer_custom_html || footerNavPages.length > 0)
                            ? 'md:grid-cols-3 lg:grid-cols-5'
                            : 'md:grid-cols-2 lg:grid-cols-4'
                        }`}>
                        {/* Company Info */}
                        <div>
                            <h3 className="text-sidebar-foreground text-lg font-bold mb-4">
                                {settings.app_name || 'RetailDaddy'}
                            </h3>
                            {settings.footer_text ? (
                                <div
                                    className="text-sm prose prose-sm max-w-none [&_*]:!text-current [&_a]:underline"
                                    dangerouslySetInnerHTML={{ __html: settings.footer_text }}
                                />
                            ) : (
                                <p className="text-sm">
                                    Your trusted online grocery store delivering fresh products right to your doorstep.
                                </p>
                            )}
                        </div>

                        {/* Quick Links */}
                        <div>
                            <h4 className="text-sidebar-foreground text-md font-semibold mb-4">Quick Links</h4>
                            <ul className="space-y-2">
                                <li>
                                    <Link href="/" className="text-sm hover:text-sidebar-foreground transition">
                                        Home
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/products" className="text-sm hover:text-sidebar-foreground transition">
                                        Products
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/about-us" className="text-sm hover:text-sidebar-foreground transition">
                                        About Us
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/contact-us" className="text-sm hover:text-sidebar-foreground transition">
                                        Contact Us
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        {/* Policies */}
                        <div>
                            <h4 className="text-sidebar-foreground text-md font-semibold mb-4">Policies</h4>
                            <ul className="space-y-2">
                                <li>
                                    <Link href="/privacy-policy" className="text-sm hover:text-sidebar-foreground transition">
                                        Privacy Policy
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/terms-and-conditions" className="text-sm hover:text-sidebar-foreground transition">
                                        Terms & Conditions
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/refund-policy" className="text-sm hover:text-sidebar-foreground transition">
                                        Refund Policy
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/cancellation-policy" className="text-sm hover:text-sidebar-foreground transition">
                                        Cancellation Policy
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        {/* Contact Info */}
                        <div>
                            <h4 className="text-sidebar-foreground text-md font-semibold mb-4">Contact</h4>
                            <ul className="space-y-2 text-sm">
                                <li>Email: {settings.app_email || 'support@retaildaddy.com'}</li>
                                <li>Phone: {settings.app_phone || '+91 1234567890'}</li>
                                {settings.app_address && <li>{settings.app_address}</li>}
                                {(settings.app_city || settings.app_state || settings.app_pincode) && (
                                    <li>
                                        {[settings.app_city, settings.app_state, settings.app_pincode]
                                            .filter(Boolean)
                                            .join(', ')}
                                    </li>
                                )}
                            </ul>
                        </div>

                        {/* Dynamic Pages Column */}
                        {footerNavPages.length > 0 && (
                            <div>
                                <h4 className="text-sidebar-foreground text-md font-semibold mb-4">Pages</h4>
                                <ul className="space-y-2">
                                    {footerNavPages.map((page) => (
                                        <li key={page.id}>
                                            <Link href={`/${page.slug}`} className="text-sm hover:text-sidebar-foreground transition">
                                                {page.title}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Custom HTML Column — rendered in Shadow DOM to isolate its CSS/JS */}
                        {settings.footer_custom_html && (
                            <div
                                ref={customHtmlRef}
                                data-footer-shadow
                                className="text-sm"
                            />
                        )}
                    </div>

                    {/* Download App */}
                    {(settings.ios_app_link || settings.android_app_link) && (
                        <div className="border-t border-sidebar-border mt-8 pt-8">
                            <div className="flex flex-col items-center gap-4">
                                <h4 className="text-sidebar-foreground text-md font-semibold">Download Our App</h4>
                                <div className="flex flex-wrap justify-center gap-4">
                                    {settings.ios_app_link && (
                                        <a
                                            href={settings.ios_app_link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-2 bg-black text-white px-5 py-2.5 rounded-lg border border-white/30 hover:bg-gray-800 hover:border-white/60 transition"
                                        >
                                            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                                                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
                                            </svg>
                                            <div className="text-left">
                                                <div className="text-xs leading-none">Download on the</div>
                                                <div className="text-sm font-semibold">App Store</div>
                                            </div>
                                        </a>
                                    )}
                                    {settings.android_app_link && (
                                        <a
                                            href={settings.android_app_link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-2 bg-black text-white px-5 py-2.5 rounded-lg border border-white/30 hover:bg-gray-800 hover:border-white/60 transition"
                                        >
                                            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                                                <path d="M3.18 23.76c.3.17.64.22.99.14l.09-.05 9.38-9.38-2.2-2.2-8.26 11.49zM20.49 10.32l-2.56-1.47-2.49 2.49 2.49 2.49 2.58-1.49c.74-.43.74-1.6-.02-2.02zM2.07.59C1.8.88 1.66 1.31 1.66 1.87v20.26c0 .57.14 1 .42 1.29l.07.06 11.36-11.36v-.27L2.14.53l-.07.06zM13.09 8.28l2.83 2.83-2.83 2.83-9.26-9.27 9.26 3.61z" />
                                            </svg>
                                            <div className="text-left">
                                                <div className="text-xs leading-none">Get it on</div>
                                                <div className="text-sm font-semibold">Google Play</div>
                                            </div>
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="border-t border-sidebar-border mt-8 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
                        <p>&copy; {new Date().getFullYear()} {settings.app_name || 'RetailDaddy'}. All rights reserved.</p>
                        {(!settings.social_links_location || settings.social_links_location === 'footer' || settings.social_links_location === 'both') && (settings.social_facebook || settings.social_instagram || settings.social_youtube) && (
                            <div className="flex items-center gap-3">
                                {settings.social_facebook && (
                                    <a
                                        href={settings.social_facebook}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label="Facebook"
                                        className="p-2 rounded-full hover:bg-sidebar-accent transition"
                                    >
                                        <Facebook className="w-5 h-5" />
                                    </a>
                                )}
                                {settings.social_instagram && (
                                    <a
                                        href={settings.social_instagram}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label="Instagram"
                                        className="p-2 rounded-full hover:bg-sidebar-accent transition"
                                    >
                                        <Instagram className="w-5 h-5" />
                                    </a>
                                )}
                                {settings.social_youtube && (
                                    <a
                                        href={settings.social_youtube}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label="YouTube"
                                        className="p-2 rounded-full hover:bg-sidebar-accent transition"
                                    >
                                        <Youtube className="w-5 h-5" />
                                    </a>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </footer>

            <WhatsAppFab />
            <CookieConsent />
            <RedirectPopup />
            <ChatBot />
        </>
    );
}
