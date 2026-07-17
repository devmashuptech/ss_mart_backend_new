import { usePage } from '@inertiajs/react';

export default function SocialProofBar() {
    const { settings } = usePage().props as { settings: Record<string, string> };

    if (settings?.social_proof_enabled !== '1') return null;

    const text = (settings?.social_proof_text || '').trim();
    if (!text) return null;

    return (
        <div className="bg-primary/5 border-b border-border text-center text-sm py-2 px-4 text-foreground">
            {text}
        </div>
    );
}
