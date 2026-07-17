import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePage } from '@inertiajs/react';

interface Banner {
    id: number;
    image: string;
    title: string | null;
    link: string | null;
}

interface BannerCarouselProps {
    banners: Banner[];
}

export default function BannerCarousel({ banners }: BannerCarouselProps) {
    const { layoutSettings } = usePage().props as { layoutSettings: Record<string, string> };

    const heightAuto = layoutSettings?.hero_height_auto === '1';
    const hMob = parseInt(layoutSettings?.hero_height_mobile || '400', 10);
    const hTab = parseInt(layoutSettings?.hero_height_tablet || '500', 10);
    const hDsk = parseInt(layoutSettings?.hero_height_desktop || '720', 10);
    const overlayOpacity = parseInt(layoutSettings?.hero_overlay_opacity || '60', 10) / 100;
    const ctaEnabled = layoutSettings?.hero_cta_enabled === '1';
    const ctaText = layoutSettings?.hero_cta_text || 'Shop Now';
    const ctaUrl = layoutSettings?.hero_cta_url || '/products';
    const imgFit = (['cover', 'contain', 'fill', 'scale-down', 'none'].includes(layoutSettings?.banner_image_fit)
        ? layoutSettings.banner_image_fit
        : 'cover') as React.CSSProperties['objectFit'];

    const [emblaRef, emblaApi] = useEmblaCarousel(
        { loop: true, align: 'start' },
        [Autoplay({ delay: 4000, stopOnInteraction: false })]
    );
    const [selectedIndex, setSelectedIndex] = useState(0);

    const scrollPrev = useCallback(() => {
        if (emblaApi) emblaApi.scrollPrev();
    }, [emblaApi]);

    const scrollNext = useCallback(() => {
        if (emblaApi) emblaApi.scrollNext();
    }, [emblaApi]);

    const scrollTo = useCallback(
        (index: number) => {
            if (emblaApi) emblaApi.scrollTo(index);
        },
        [emblaApi]
    );

    const onSelect = useCallback(() => {
        if (!emblaApi) return;
        setSelectedIndex(emblaApi.selectedScrollSnap());
    }, [emblaApi]);

    useEffect(() => {
        if (!emblaApi) return;
        onSelect();
        emblaApi.on('select', onSelect);
        emblaApi.on('reInit', onSelect);
    }, [emblaApi, onSelect]);

    if (banners.length === 0) return null;

    const overlayStyle: React.CSSProperties = {
        background: `linear-gradient(to top, rgba(0,0,0,${overlayOpacity}) 0%, rgba(0,0,0,${overlayOpacity * 0.35}) 60%, transparent 100%)`,
    };

    return (
        <div className="relative w-full">
            {/* Responsive height injection */}
            <style>{heightAuto
                ? `.hero-slide { position: relative; width: 100%; padding-top: 56.25%; /* 16:9 */ } .hero-slide > * { position: absolute; inset: 0; }`
                : `.hero-slide { height: ${hMob}px; } @media (min-width: 768px)  { .hero-slide { height: ${hTab}px; } } @media (min-width: 1024px) { .hero-slide { height: ${hDsk}px; } }`
            }</style>

            <div className="overflow-hidden" ref={emblaRef}>
                <div className="flex">
                    {banners.map((banner) => (
                        <div key={banner.id} className="flex-[0_0_100%] min-w-0">
                            <div className="relative hero-slide">
                                {banner.link ? (
                                    <a href={banner.link} className="block w-full h-full">
                                        <img
                                            src={banner.image}
                                            alt={banner.title || 'Banner'}
                                            className="w-full h-full object-cover"
                                        />
                                        {/* Overlay always rendered so opacity setting always applies */}
                                        <div className="absolute inset-0" style={overlayStyle} />
                                        {(banner.title || ctaEnabled) && (
                                            <div className="absolute inset-0 flex items-end">
                                                <div className="p-8 w-full">
                                                    {banner.title && (
                                                        <h2 className="text-3xl md:text-5xl font-bold text-white drop-shadow-lg mb-3">
                                                            {banner.title}
                                                        </h2>
                                                    )}
                                                    {ctaEnabled && (
                                                        <span className="inline-block bg-primary text-primary-foreground px-6 py-2.5 rounded-lg font-semibold text-sm hover:bg-primary/90 transition">
                                                            {ctaText}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </a>
                                ) : (
                                    <>
                                        <img
                                            src={banner.image}
                                            alt={banner.title || 'Banner'}
                                            className="w-full h-full"
                                            style={{ objectFit: imgFit }}
                                        />
                                        {/* Overlay always rendered so opacity setting always applies */}
                                        <div className="absolute inset-0" style={overlayStyle} />
                                        {(banner.title || ctaEnabled) && (
                                            <div className="absolute inset-0 flex items-end">
                                                <div className="p-8 w-full">
                                                    {banner.title && (
                                                        <h2 className="text-3xl md:text-5xl font-bold text-white drop-shadow-lg mb-3">
                                                            {banner.title}
                                                        </h2>
                                                    )}
                                                    {ctaEnabled && ctaUrl && (
                                                        <a
                                                            href={ctaUrl}
                                                            className="inline-block bg-primary text-primary-foreground px-6 py-2.5 rounded-lg font-semibold text-sm hover:bg-primary/90 transition"
                                                        >
                                                            {ctaText}
                                                        </a>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Navigation Buttons */}
            {banners.length > 1 && (
                <>
                    <Button
                        variant="outline"
                        size="icon"
                        className="absolute left-4 top-1/2 -translate-y-1/2 bg-card/80 hover:bg-card shadow-lg"
                        onClick={scrollPrev}
                    >
                        <ChevronLeft className="h-6 w-6" />
                    </Button>
                    <Button
                        variant="outline"
                        size="icon"
                        className="absolute right-4 top-1/2 -translate-y-1/2 bg-card/80 hover:bg-card shadow-lg"
                        onClick={scrollNext}
                    >
                        <ChevronRight className="h-6 w-6" />
                    </Button>

                    {/* Dots Navigation */}
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
                        {banners.map((_, index) => (
                            <button
                                key={index}
                                className={`w-2.5 h-2.5 rounded-full transition-all ${index === selectedIndex
                                    ? 'bg-white w-8'
                                    : 'bg-white/50 hover:bg-white/75'
                                    }`}
                                onClick={() => scrollTo(index)}
                                aria-label={`Go to slide ${index + 1}`}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
