import { CreditCard, MapPin, Smile, Truck } from 'lucide-react';

const features = [
  {
    icon: CreditCard,
    title: 'Installments Without Card',
    description: 'Easy Payment Option'
  },
  {
    icon: MapPin,
    title: 'Track Your Order Online',
    description: 'Order Location Check'
  },
  {
    icon: Smile,
    title: '100% Happy Customers',
    description: 'Happy Customer Feedbacks'
  },
  {
    icon: Truck,
    title: 'Free Delivery From $70',
    description: 'Home Delivery Available'
  }
];

export const FeaturesBar = () => {
  return (
    <section className="py-6 bg-white border-b border-gray-100" data-testid="features-bar">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {features.map((feature, index) => (
            <div 
              key={index} 
              className="flex items-center gap-3 p-4 rounded-2xl hover:bg-gray-50 transition-colors"
              data-testid={`feature-${index}`}
            >
              <div className="w-12 h-12 rounded-full bg-primary-50 flex items-center justify-center flex-shrink-0">
                <feature.icon className="text-primary-main" size={22} />
              </div>
              <div>
                <h4 className="font-semibold text-sm text-gray-900 font-['Manrope']">{feature.title}</h4>
                <p className="text-xs text-gray-500 mt-0.5">{feature.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
