import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './ui/button';

const slides = [
  {
    id: 1,
    badge: 'Get up to 30% off on your first $150 purchase',
    title: "Don't miss our amazing",
    highlight: 'grocery deals',
    description: 'We have prepared special discounts for you on grocery products. Don\'t miss these opportunities...',
    image: 'https://images.pexels.com/photos/27926903/pexels-photo-27926903.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
    bgColor: 'bg-gradient-to-br from-green-50 to-yellow-50'
  },
  {
    id: 2,
    badge: 'Get up to 10% off on your first $250 purchase',
    title: 'Check out our incredible',
    highlight: 'deals today',
    description: 'Fresh organic products delivered to your doorstep. Quality guaranteed!',
    image: 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjd8MHwxfHNlYXJjaHwyfHxoZWFsdGh5JTIwYnJlYWtmYXN0JTIwYm93bCUyMHNtb290aGllfGVufDB8fHx8MTc3MTY2MjI2MHww&ixlib=rb-4.1.0&q=85',
    bgColor: 'bg-gradient-to-br from-orange-50 to-green-50'
  }
];

export const HeroSection = () => {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  return (
    <section className="relative overflow-hidden" data-testid="hero-section">
      <div className={`${slides[currentSlide].bgColor} transition-colors duration-500`}>
        <div className="container mx-auto px-4 max-w-7xl">
          <div className="grid lg:grid-cols-2 gap-8 items-center min-h-[500px] md:min-h-[600px] py-12">
            {/* Content */}
            <div className="space-y-6 animate-fade-in-up" key={currentSlide}>
              <span className="inline-block bg-secondary-main text-primary-main px-4 py-2 rounded-full text-sm font-semibold">
                {slides[currentSlide].badge}
              </span>
              
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-gray-900 font-['Manrope'] leading-tight">
                {slides[currentSlide].title}{' '}
                <span className="text-primary-main">{slides[currentSlide].highlight}</span>
              </h1>
              
              <p className="text-gray-600 text-lg max-w-md">
                {slides[currentSlide].description}
              </p>
              
              <div className="flex flex-wrap gap-4 pt-4">
                <Button className="btn-primary text-base" data-testid="shop-now-btn">
                  Shop Now
                </Button>
                <Button variant="outline" className="btn-outline text-base" data-testid="learn-more-btn">
                  Learn More
                </Button>
              </div>
            </div>

            {/* Image */}
            <div className="relative flex justify-center lg:justify-end">
              <div className="relative w-full max-w-lg">
                <div className="absolute -inset-4 bg-primary-main/10 rounded-full blur-3xl"></div>
                <img
                  src={slides[currentSlide].image}
                  alt="Fresh groceries"
                  className="relative w-full h-[300px] md:h-[400px] object-cover rounded-3xl shadow-2xl"
                  data-testid="hero-image"
                />
                
                {/* Floating Badge */}
                <div className="absolute -bottom-4 -left-4 bg-white rounded-2xl p-4 shadow-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-secondary-main rounded-full flex items-center justify-center">
                      <span className="text-2xl font-bold text-primary-main">30%</span>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Special</p>
                      <p className="font-bold text-gray-900">Discount</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Arrows */}
      <button
        onClick={prevSlide}
        className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/80 hover:bg-white rounded-full flex items-center justify-center shadow-lg transition-all hover:scale-110"
        data-testid="prev-slide-btn"
      >
        <ChevronLeft size={24} className="text-gray-700" />
      </button>
      
      <button
        onClick={nextSlide}
        className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/80 hover:bg-white rounded-full flex items-center justify-center shadow-lg transition-all hover:scale-110"
        data-testid="next-slide-btn"
      >
        <ChevronRight size={24} className="text-gray-700" />
      </button>

      {/* Dots */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2">
        {slides.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentSlide(index)}
            className={`w-3 h-3 rounded-full transition-all ${
              index === currentSlide 
                ? 'bg-primary-main w-8' 
                : 'bg-gray-300 hover:bg-gray-400'
            }`}
            data-testid={`slide-dot-${index}`}
          />
        ))}
      </div>
    </section>
  );
};
