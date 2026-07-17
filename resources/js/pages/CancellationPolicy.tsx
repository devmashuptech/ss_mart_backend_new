import { Head } from '@inertiajs/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ShadowContent from '@/components/ShadowContent';

interface CancellationPolicyProps {
    cartCount: number;
    content: string;
    title: string;
}

export default function CancellationPolicy({ cartCount, content, title }: CancellationPolicyProps) {
    return (
        <>
            <Head title={title} />

            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                <main className="flex-grow">
                    <div className="bg-card border-b shadow-sm">
                        <div className="container mx-auto px-4 py-6">
                            <h1 className="text-3xl font-bold text-foreground">{title}</h1>
                        </div>
                    </div>

                    <div className="container mx-auto px-4 py-8">
                        <div className="bg-card rounded-lg shadow-sm p-8">
                            <ShadowContent html={content} className="prose prose-lg max-w-none" />
                        </div>
                    </div>
                </main>

                <Footer />
            </div>
        </>
    );
}
