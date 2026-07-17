import { useState } from 'react';
import { Plus, Star, Heart } from 'lucide-react';
import { toast } from 'sonner';

const tabs = ['All Products', 'Frozen Foods', 'Diet Foods', 'Healthy Foods', 'Vitamin Items'];

const products = [
  {
    id: 1,
    name: 'Organic Fresh Avocado',
    category: 'Vegetables',
    price: 36.00,
    originalPrice: 63.00,
    discount: 25,
    rating: 4.5,
    reviews: 128,
    image: 'https://images.unsplash.com/photo-1765461107744-3834d48e6dd2?crop=entropy&cs=srgb&fm=jpg&w=400',
    weight: '500g Pack'
  },
  {
    id: 2,
    name: 'Fresh Orange Juice',
    category: 'Beverages',
    price: 24.00,
    originalPrice: 32.00,
    discount: 25,
    rating: 4.8,
    reviews: 256,
    image: 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?crop=entropy&cs=srgb&fm=jpg&w=400',
    weight: '1L Bottle'
  },
  {
    id: 3,
    name: 'Healthy Smoothie Bowl',
    category: 'Healthy Foods',
    price: 18.00,
    originalPrice: 25.00,
    discount: 28,
    rating: 4.6,
    reviews: 89,
    image: 'https://images.pexels.com/photos/11161335/pexels-photo-11161335.jpeg?auto=compress&cs=tinysrgb&w=400',
    weight: '350g Bowl'
  },
  {
    id: 4,
    name: 'Artisan Sourdough Bread',
    category: 'Bakery',
    price: 8.50,
    originalPrice: 12.00,
    discount: 30,
    rating: 4.9,
    reviews: 312,
    image: 'https://images.pexels.com/photos/29307618/pexels-photo-29307618.jpeg?auto=compress&cs=tinysrgb&w=400',
    weight: '400g Loaf'
  },
  {
    id: 5,
    name: 'Organic Mixed Fruits',
    category: 'Fruits',
    price: 28.00,
    originalPrice: 40.00,
    discount: 30,
    rating: 4.7,
    reviews: 178,
    image: 'https://images.unsplash.com/photo-1605447813584-26aeb3f8e6ae?crop=entropy&cs=srgb&fm=jpg&w=400',
    weight: '1kg Box'
  },
  {
    id: 6,
    name: 'Fresh Bakery Croissant',
    category: 'Bakery',
    price: 15.00,
    originalPrice: 20.00,
    discount: 25,
    rating: 4.4,
    reviews: 95,
    image: 'https://images.pexels.com/photos/30853716/pexels-photo-30853716.jpeg?auto=compress&cs=tinysrgb&w=400',
    weight: '6 Pack'
  },
  {
    id: 7,
    name: 'Organic Vegetable Box',
    category: 'Vegetables',
    price: 45.00,
    originalPrice: 60.00,
    discount: 25,
    rating: 4.8,
    reviews: 203,
    image: 'https://images.unsplash.com/photo-1672075805815-7cfb52f02e3f?crop=entropy&cs=srgb&fm=jpg&w=400',
    weight: '2kg Box'
  },
  {
    id: 8,
    name: 'Premium Protein Mix',
    category: 'Healthy Foods',
    price: 55.00,
    originalPrice: 75.00,
    discount: 27,
    rating: 4.6,
    reviews: 167,
    image: 'https://images.pexels.com/photos/12101208/pexels-photo-12101208.jpeg?auto=compress&cs=tinysrgb&w=400',
    weight: '500g Pack'
  }
];

export const PopularProducts = () => {
  const [activeTab, setActiveTab] = useState(0);

  const handleAddToCart = (product) => {
    toast.success(`${product.name} added to cart!`, {
      description: `${product.weight} - $${product.price.toFixed(2)}`
    });
  };

  return (
    <section className="py-16 bg-cream" data-testid="popular-products">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-10">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 font-['Manrope']">
              Popular Products
            </h2>
            <p className="text-gray-500 mt-2">
              Don't miss our amazing deals on fresh organic products
            </p>
          </div>
          
          {/* Tabs */}
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab, index) => (
              <button
                key={index}
                onClick={() => setActiveTab(index)}
                className={`tab-item ${activeTab === index ? 'active' : ''}`}
                data-testid={`tab-${index}`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product) => (
            <div
              key={product.id}
              className="bg-white rounded-2xl p-4 border border-gray-100 hover:border-primary-main/20 hover:shadow-lg transition-all duration-300 group"
              data-testid={`product-${product.id}`}
            >
              {/* Image Container */}
              <div className="product-image-container relative aspect-square mb-4">
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
                
                {/* Discount Badge */}
                <span className="discount-badge">
                  {product.discount}% Off
                </span>
                
                {/* Wishlist Button */}
                <button className="absolute top-3 right-3 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50">
                  <Heart size={16} className="text-gray-400 hover:text-red-500" />
                </button>
              </div>

              {/* Content */}
              <div className="space-y-2">
                <span className="text-xs text-gray-400 uppercase tracking-wide">
                  {product.category}
                </span>
                
                <h3 className="font-semibold text-gray-900 font-['Manrope'] line-clamp-2 min-h-[48px]">
                  {product.name}
                </h3>
                
                <p className="text-sm text-gray-500">{product.weight}</p>
                
                {/* Rating */}
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      size={14}
                      className={i < Math.floor(product.rating) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}
                    />
                  ))}
                  <span className="text-xs text-gray-400 ml-1">({product.reviews})</span>
                </div>
                
                {/* Price & Add Button */}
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
                    className="add-btn"
                    data-testid={`add-to-cart-${product.id}`}
                  >
                    <Plus size={16} />
                    Add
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
