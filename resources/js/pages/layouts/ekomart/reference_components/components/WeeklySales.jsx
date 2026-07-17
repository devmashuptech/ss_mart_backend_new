import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { toast } from 'sonner';

const saleProducts = [
  {
    id: 1,
    name: 'Fresh Organic Spinach',
    price: 12.00,
    originalPrice: 18.00,
    image: 'https://images.unsplash.com/photo-1765461107744-3834d48e6dd2?crop=entropy&cs=srgb&fm=jpg&w=300',
    weight: '250g Pack'
  },
  {
    id: 2,
    name: 'Natural Honey Jar',
    price: 22.00,
    originalPrice: 30.00,
    image: 'https://images.pexels.com/photos/12101208/pexels-photo-12101208.jpeg?auto=compress&cs=tinysrgb&w=300',
    weight: '500ml Jar'
  },
  {
    id: 3,
    name: 'Fresh Blueberries', 
    price: 15.00,
    originalPrice: 22.00,
    image: 'https://images.unsplash.com/photo-1605447813584-26aeb3f8e6ae?crop=entropy&cs=srgb&fm=jpg&w=300',
    weight: '200g Pack'
  },
  {
    id: 4,
    name: 'Whole Grain Bread',
    price: 8.00,
    originalPrice: 12.00,
    image: 'https://images.pexels.com/photos/29307618/pexels-photo-29307618.jpeg?auto=compress&cs=tinysrgb&w=300',
    weight: '400g Loaf'
  },
  {
    id: 5,
    name: 'Green Detox Smoothie',
    price: 9.50,
    originalPrice: 14.00,
    image: 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?crop=entropy&cs=srgb&fm=jpg&w=300',
    weight: '350ml Bottle'
  },
  {
    id: 6,
    name: 'Organic Mixed Nuts',
    price: 28.00,
    originalPrice: 38.00,
    image: 'https://images.pexels.com/photos/11161335/pexels-photo-11161335.jpeg?auto=compress&cs=tinysrgb&w=300',
    weight: '400g Pack'
  }
];

export const WeeklySales = () => {
  const [scrollPosition, setScrollPosition] = useState(0);

  const handleAddToCart = (product) => {
    toast.success(`${product.name} added to cart!`, {
      description: `${product.weight} - $${product.price.toFixed(2)}`
    });
  };

  const scroll = (direction) => {
    const container = document.getElementById('sales-container');
    if (container) {
      const scrollAmount = 300;
      const newPosition = direction === 'left' 
        ? scrollPosition - scrollAmount 
        : scrollPosition + scrollAmount;
      container.scrollTo({ left: newPosition, behavior: 'smooth' });
      setScrollPosition(newPosition);
    }
  };

  return (
    <section className="py-16 bg-white" data-testid="weekly-sales">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 font-['Manrope']">
              Don't miss this week's sales
            </h2>
            <p className="text-gray-500 mt-2">
              Limited time offers on selected products
            </p>
          </div>
          
          <div className="hidden md:flex gap-2">
            <button
              onClick={() => scroll('left')}
              className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors"
              data-testid="scroll-left-btn"
            >
              <ChevronLeft size={20} className="text-gray-600" />
            </button>
            <button
              onClick={() => scroll('right')}
              className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors"
              data-testid="scroll-right-btn"
            >
              <ChevronRight size={20} className="text-gray-600" />
            </button>
          </div>
        </div>

        {/* Scrollable Products */}
        <div
          id="sales-container"
          className="scroll-container scrollbar-hide"
        >
          {saleProducts.map((product) => (
            <div
              key={product.id}
              className="w-64 bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-lg hover:border-primary-main/20 transition-all duration-300 group"
              data-testid={`sale-product-${product.id}`}
            >
              {/* Image */}
              <div className="relative aspect-square bg-gray-50 overflow-hidden">
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span className="sale-badge">On Sale</span>
              </div>

              {/* Content */}
              <div className="p-4 space-y-2">
                <h3 className="font-semibold text-gray-900 font-['Manrope']">
                  {product.name}
                </h3>
                <p className="text-sm text-gray-500">{product.weight}</p>
                
                <div className="flex items-center justify-between pt-2">
                  <div>
                    <span className="text-lg font-bold text-primary-main">
                      ${product.price.toFixed(2)}
                    </span>
                    <span className="text-sm text-gray-400 line-through ml-2">
                      ${product.originalPrice.toFixed(2)}
                    </span>
                  </div>
                  
                  <button
                    onClick={() => handleAddToCart(product)}
                    className="w-10 h-10 rounded-full bg-primary-main text-white flex items-center justify-center hover:bg-primary-light transition-colors"
                    data-testid={`add-sale-${product.id}`}
                  >
                    <Plus size={20} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
