import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

type Transition = 'scroll' | 'fade' | 'slide-up' | 'flip';
type Speed = 'slow' | 'medium' | 'fast';

const SPEED_MS: Record<Speed, { scroll: number; cycle: number }> = {
    slow: { scroll: 50, cycle: 5000 },
    medium: { scroll: 30, cycle: 3000 },
    fast: { scroll: 18, cycle: 1800 },
};

export default function MarqueeBanner() {
    const { settings } = usePage().props as unknown as { settings: Record<string, string> };

    const enabled = settings?.marquee_enabled === '1';
    const rawMessages = settings?.marquee_messages || 'Welcome to our store';
    const messages = rawMessages.split('|').map((m) => m.trim()).filter(Boolean);
    const bgColor = settings?.marquee_bg_color || '#1a1a1a';
    const textColor = settings?.marquee_text_color || '#ffffff';
    const transition = (settings?.marquee_transition || 'scroll') as Transition;
    const speed = (settings?.marquee_speed || 'medium') as Speed;

    const [active, setActive] = useState(0);
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        if (!enabled || transition === 'scroll' || messages.length <= 1) return;

        const cycleMs = SPEED_MS[speed].cycle;
        const interval = setInterval(() => {
            setVisible(false);
            setTimeout(() => {
                setActive((prev) => (prev + 1) % messages.length);
                setVisible(true);
            }, 350);
        }, cycleMs);

        return () => clearInterval(interval);
    }, [enabled, transition, speed, messages.length]);

    if (!enabled || messages.length === 0) return null;

    // Scroll animation — duplicate text for seamless loop
    if (transition === 'scroll') {
        const scrollDuration = `${SPEED_MS[speed].scroll}s`;
        const joined = messages.join('   •   ');

        return (
            <div
                className="overflow-hidden whitespace-nowrap text-sm font-medium py-2"
                style={{ backgroundColor: bgColor, color: textColor }}
            >
                <span
                    className="inline-block"
                    style={{
                        animation: `marqueeBanner ${scrollDuration} linear infinite`,
                    }}
                >
                    {joined}&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;{joined}
                </span>

                <style>{`
                    @keyframes marqueeBanner {
                        0%   { transform: translateX(0); }
                        100% { transform: translateX(-50%); }
                    }
                `}</style>
            </div>
        );
    }

    // Fade / Slide-up / Flip — cycle through messages
    const styleMap: Record<Transition, React.CSSProperties> = {
        scroll: {},
        fade: { transition: 'opacity 0.35s ease', opacity: visible ? 1 : 0 },
        'slide-up': {
            transition: 'opacity 0.35s ease, transform 0.35s ease',
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(-10px)',
        },
        flip: {
            transition: 'opacity 0.35s ease, transform 0.35s ease',
            opacity: visible ? 1 : 0,
            transform: visible ? 'rotateX(0deg)' : 'rotateX(90deg)',
        },
    };

    return (
        <div
            className="text-sm font-medium py-2 px-4 text-center"
            style={{ backgroundColor: bgColor, color: textColor, perspective: '400px' }}
        >
            <span style={styleMap[transition] || {}}>
                {messages[active]}
            </span>
        </div>
    );
}
