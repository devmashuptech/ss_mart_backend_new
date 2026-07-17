import { useRef, useEffect } from 'react';

/**
 * Renders arbitrary HTML inside a Shadow DOM so that any <style> or inline
 * CSS within the content is fully isolated from the host page styles.
 *
 * Usage:
 *   <ShadowContent html={content} className="..." />
 */
interface ShadowContentProps {
    html: string;
    className?: string;
}

export default function ShadowContent({ html, className }: ShadowContentProps) {
    const hostRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = hostRef.current;
        if (!el) return;

        // Reuse an existing shadow root or create a new one
        const shadow = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
        shadow.innerHTML = html;

        // Re-execute <script> tags (innerHTML does not run them)
        shadow.querySelectorAll('script').forEach((oldScript) => {
            const newScript = document.createElement('script');
            Array.from(oldScript.attributes).forEach((attr) =>
                newScript.setAttribute(attr.name, attr.value),
            );
            newScript.textContent = oldScript.textContent ?? '';
            oldScript.parentNode?.replaceChild(newScript, oldScript);
        });
    }, [html]);

    // The host div is intentionally empty — content lives in the shadow root.
    return <div ref={hostRef} className={className} />;
}
