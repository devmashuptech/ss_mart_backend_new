import { Link, usePage } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function CookieConsent() {
    const { settings } = usePage().props as unknown as { settings: Record<string, string> };
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        if (settings?.cookie_enabled !== '1') return;
        try {
            if (!localStorage.getItem('cookie_accepted')) {
                setVisible(true);
            }
        } catch {
            // localStorage may be unavailable (e.g. incognito restrictions)
        }
    }, [settings?.cookie_enabled]);

    if (!visible) return null;

    const handleAccept = () => {
        try {
            localStorage.setItem('cookie_accepted', '1');
        } catch { /* noop */ }
        setVisible(false);
    };

    const text = settings?.cookie_text || 'We use cookies to improve your experience.';
    const btnText = settings?.cookie_btn_text || 'Accept';
    const policyUrl = settings?.cookie_policy_url || '/privacy-policy';

    return (
        <div className="fixed bottom-0 left-0 right-0 z-100 bg-card border-t border-border shadow-lg">
            <div className="container mx-auto flex items-center justify-between gap-4 flex-wrap p-4">
                <p className="text-sm text-foreground flex-1 min-w-50">
                    {text}{' '}
                    <Link href={policyUrl} className="text-primary hover:underline font-medium">
                        Learn more
                    </Link>
                </p>
                <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" onClick={handleAccept}>
                        {btnText}
                    </Button>
                    <button
                        type="button"
                        aria-label="Dismiss"
                        onClick={() => setVisible(false)}
                        className="text-muted-foreground hover:text-foreground transition p-1"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    );
}
