import { Link } from '@inertiajs/react';
import { useLayoutSettings } from '@/lib/layout';

interface Props {
    title?: string;
    subtitle?: string;
    buttonText?: string;
    buttonHref?: string;
}

export default function CtaSection({
    title = 'Start Shopping Today!',
    subtitle = 'Get fresh groceries delivered to your doorstep',
    buttonText = 'Browse Products',
    buttonHref = '/products',
}: Props) {
    const { containerClass } = useLayoutSettings();
    return (
        <section className="py-16 bg-primary">
            <div className={`${containerClass} text-center`}>
                <h2 className="text-4xl font-bold mb-4 text-primary-foreground">{title}</h2>
                <p className="text-xl mb-8 text-primary-foreground/80">{subtitle}</p>
                <Link
                    href={buttonHref}
                    className="inline-block bg-primary-foreground text-primary px-8 py-3 rounded-lg font-semibold hover:opacity-90 transition"
                >
                    {buttonText}
                </Link>
            </div>
        </section>
    );
}
