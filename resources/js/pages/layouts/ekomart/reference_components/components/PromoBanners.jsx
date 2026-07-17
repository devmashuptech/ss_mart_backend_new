import { ArrowRight } from 'lucide-react';

const banners = [
  {
    id: 1,
    tag: 'Weekend Discount',
    title: 'Drink Fresh Corn Juice',
    subtitle: 'Good Taste',
    bgColor: 'bg-orange-50',
    accentColor: 'text-orange-600',
    image: 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?crop=entropy&cs=srgb&fm=jpg&w=300'
  },
  {
    id: 2,
    tag: 'Weekend Discount',
    title: 'Organic Lemon Flavored',
    subtitle: 'Banana Chips',
    bgColor: 'bg-green-50',
    accentColor: 'text-green-600',
    image: 'https://images.pexels.com/photos/11161335/pexels-photo-11161335.jpeg?auto=compress&cs=tinysrgb&w=300'
  },
  {
    id: 3,
    tag: 'Weekend Discount',
    title: 'Nozes Pecanera Brasil',
    subtitle: 'Chocolate Snacks',
    bgColor: 'bg-amber-50',
    accentColor: 'text-amber-600',
    image: 'https://images.pexels.com/photos/29307618/pexels-photo-29307618.jpeg?auto=compress&cs=tinysrgb&w=300'
  }
];

export const PromoBanners = () => {
  return (
    <section className="py-16 bg-white" data-testid="promo-banners">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {banners.map((banner) => (
            <div
              key={banner.id}
              className={`promo-banner ${banner.bgColor} flex items-center justify-between group cursor-pointer`}
              data-testid={`promo-banner-${banner.id}`}
            >
              <div className="space-y-3 flex-1">
                <span className={`inline-block ${banner.accentColor} text-sm font-semibold`}>
                  {banner.tag}
                </span>
                <h3 className="text-xl font-bold text-gray-900 font-['Manrope'] leading-tight">
                  {banner.title}
                  <br />
                  {banner.subtitle}
                </h3>
                <a
                  href="#"
                  className="inline-flex items-center gap-2 text-primary-main font-semibold text-sm group-hover:gap-3 transition-all"
                >
                  Shop Now
                  <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                </a>
              </div>
              <div className="w-24 h-24 md:w-28 md:h-28 rounded-2xl overflow-hidden flex-shrink-0">
                <img
                  src={banner.image}
                  alt={banner.title}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
