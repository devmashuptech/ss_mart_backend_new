import { usePage } from '@inertiajs/react';
import { useState, useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function RedirectPopup() {
    const { settings } = usePage().props as unknown as { settings: Record<string, string> };
    const [visible, setVisible] = useState(false);

    const canShow = useCallback((): boolean => {
        if (settings?.popup_enabled !== '1') return false;
        const oncePerSession = settings?.popup_once_per_session !== '0';
        if (oncePerSession) {
            try {
                if (sessionStorage.getItem('popup_shown')) return false;
            } catch { /* noop */ }
        }
        return true;
    }, [settings?.popup_enabled, settings?.popup_once_per_session]);

    const doShow = useCallback(() => {
        if (!canShow()) return;
        setVisible(true);
        if (settings?.popup_once_per_session !== '0') {
            try { sessionStorage.setItem('popup_shown', '1'); } catch { /* noop */ }
        }
    }, [canShow, settings?.popup_once_per_session]);

    useEffect(() => {
        if (!canShow()) return;

        const trigger = settings?.popup_trigger || 'delay';
        const delayMs = Math.max(0, parseInt(settings?.popup_delay || '3', 10)) * 1000;

        if (trigger === 'load') {
            doShow();
            return;
        }

        if (trigger === 'delay') {
            const t = setTimeout(doShow, delayMs);
            return () => clearTimeout(t);
        }

        if (trigger === 'exit') {
            const handler = (e: MouseEvent) => {
                if (e.clientY < 10) doShow();
            };
            document.addEventListener('mouseleave', handler);
            return () => document.removeEventListener('mouseleave', handler);
        }
    }, [canShow, doShow, settings?.popup_trigger, settings?.popup_delay]);

    if (!visible) return null;

    const title = settings?.popup_title || '';
    const body = settings?.popup_body || '';
    const btnLabel = settings?.popup_btn_label || '';
    const btnUrl = settings?.popup_btn_url || '';
    const image = settings?.popup_image || '';

    return (
        <div
            className="fixed inset-0 z-200 flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
            onClick={(e) => { if (e.target === e.currentTarget) setVisible(false); }}
        >
            <div className="bg-card border border-border rounded-xl shadow-2xl max-w-md w-full relative overflow-hidden">
                {/* Close button */}
                <button
                    type="button"
                    aria-label="Close popup"
                    onClick={() => setVisible(false)}
                    className="absolute top-3 right-3 z-10 text-muted-foreground hover:text-foreground transition p-1 rounded-md hover:bg-muted bg-card/80"
                >
                    <X className="w-5 h-5" />
                </button>

                {/* Banner image – only rendered when set */}
                {image && (
                    <img
                        src={image}
                        alt="Popup banner"
                        className="w-full max-h-52 object-cover"
                    />
                )}

                <div className={image ? 'p-6' : 'p-6 pt-8'}>
                    {title && (
                        <h2 className="text-xl font-bold text-foreground mb-3">{title}</h2>
                    )}
                    {body && (
                        <p className="text-muted-foreground text-sm mb-5">{body}</p>
                    )}
                    {btnLabel && btnUrl && (
                        <a href={btnUrl} onClick={() => setVisible(false)}>
                            <Button className="w-full">{btnLabel}</Button>
                        </a>
                    )}
                    {!btnLabel && !title && !body && (
                        <p className="text-muted-foreground text-sm text-center">Configure popup content in Site Config.</p>
                    )}
                </div>
            </div>
        </div>
    );
}
