import { useState } from 'react';
import { Search, ShoppingCart, User, Menu, X, Phone, ChevronDown, Heart } from 'lucide-react';
import { Button } from './ui/button';

export const Header = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartCount] = useState(3);

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm shadow-sm" data-testid="header">
      {/* Top Bar */}
      <div className="bg-primary-main text-white py-2" data-testid="top-bar">
        <div className="container mx-auto px-4 max-w-7xl flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <Phone size={14} />
            <span className="hidden sm:inline">Need help? Call us:</span>
            <a href="tel:+12345697871" className="font-semibold hover:text-yellow-300 transition-colors">
              +1 234 569 7871
            </a>
          </div>
          <div className="hidden md:flex items-center gap-6">
            <a href="#" className="hover:text-yellow-300 transition-colors">Track Order</a>
            <span className="text-white/30">|</span>
            <a href="#" className="hover:text-yellow-300 transition-colors">Help Center</a>
            <span className="text-white/30">|</span>
            <a href="#" className="hover:text-yellow-300 transition-colors">About Us</a>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="border-b border-gray-100" data-testid="main-header">
        <div className="container mx-auto px-4 max-w-7xl py-4">
          <div className="flex items-center justify-between gap-4">
            {/* Logo */}
            <a href="/" className="flex items-center gap-2" data-testid="logo">
              <div className="w-10 h-10 rounded-full bg-primary-main flex items-center justify-center">
                <span className="text-white font-bold text-xl">E</span>
              </div>
              <span className="text-2xl font-bold text-primary-main font-['Manrope']">
                Ekomart
              </span>
            </a>

            {/* Search Bar - Desktop */}
            <div className="hidden md:flex flex-1 max-w-xl relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search for products, categories..."
                className="search-input"
                data-testid="search-input"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3">
              <a href="#" className="hidden sm:flex items-center gap-2 text-sm text-gray-600 hover:text-primary-main transition-colors" data-testid="signin-link">
                <User size={20} />
                <span className="hidden lg:inline">Sign In / Sign Up</span>
              </a>

              <button className="hidden sm:flex p-2 hover:bg-gray-100 rounded-full transition-colors" data-testid="wishlist-btn">
                <Heart size={22} className="text-gray-600" />
              </button>

              <button className="relative p-2 hover:bg-gray-100 rounded-full transition-colors" data-testid="cart-btn">
                <ShoppingCart size={22} className="text-gray-600" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-secondary-main text-primary-main text-xs font-bold rounded-full flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>

              {/* Mobile Menu Button */}
              <button
                className="md:hidden p-2 hover:bg-gray-100 rounded-full transition-colors"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                data-testid="mobile-menu-btn"
              >
                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>

          {/* Search Bar - Mobile */}
          <div className="md:hidden mt-4 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="Search products..."
              className="search-input text-sm"
            />
          </div>
        </div>
      </div>

      {/* Navigation Bar */}
      <nav className="hidden md:block border-b border-gray-100" data-testid="nav-bar">
        <div className="container mx-auto px-4 max-w-7xl">
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-8">
              <Button 
                className="bg-primary-main hover:bg-primary-light text-white rounded-full flex items-center gap-2"
                data-testid="browse-categories-btn"
              >
                <Menu size={18} />
                Browse All Categories
                <ChevronDown size={16} />
              </Button>
              
              <div className="flex items-center gap-6">
                <a href="#" className="text-gray-700 hover:text-primary-main font-medium transition-colors">Home</a>
                <a href="#" className="text-gray-700 hover:text-primary-main font-medium transition-colors">Shop</a>
                <a href="#" className="text-gray-700 hover:text-primary-main font-medium transition-colors">Deals</a>
                <a href="#" className="text-gray-700 hover:text-primary-main font-medium transition-colors">About</a>
                <a href="#" className="text-gray-700 hover:text-primary-main font-medium transition-colors">Contact</a>
              </div>
            </div>

            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span className="text-primary-main font-semibold">🔥 Hot Deals:</span>
              <span>Free shipping on orders over $70!</span>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 py-4" data-testid="mobile-menu">
          <div className="container mx-auto px-4 space-y-4">
            <a href="#" className="block py-2 text-gray-700 hover:text-primary-main font-medium">Home</a>
            <a href="#" className="block py-2 text-gray-700 hover:text-primary-main font-medium">Shop</a>
            <a href="#" className="block py-2 text-gray-700 hover:text-primary-main font-medium">Deals</a>
            <a href="#" className="block py-2 text-gray-700 hover:text-primary-main font-medium">About</a>
            <a href="#" className="block py-2 text-gray-700 hover:text-primary-main font-medium">Contact</a>
            <hr className="my-4" />
            <a href="#" className="flex items-center gap-2 py-2 text-gray-700 hover:text-primary-main">
              <User size={18} />
              Sign In / Sign Up
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
