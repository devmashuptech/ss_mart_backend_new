import { MapPin, Phone, MessageCircle, Facebook, Twitter, Instagram, Youtube } from 'lucide-react';

const footerLinks = {
  company: [
    { name: 'About Us', href: '#' },
    { name: 'Careers', href: '#' },
    { name: 'Store Locations', href: '#' },
    { name: 'Our Blog', href: '#' },
    { name: 'Reviews', href: '#' }
  ],
  help: [
    { name: 'Delivery Information', href: '#' },
    { name: 'Privacy Policy', href: '#' },
    { name: 'Terms & Conditions', href: '#' },
    { name: 'Support Center', href: '#' },
    { name: 'FAQs', href: '#' }
  ],
  categories: [
    { name: 'Vegetables', href: '#' },
    { name: 'Fresh Fruits', href: '#' },
    { name: 'Meat & Fish', href: '#' },
    { name: 'Bakery', href: '#' },
    { name: 'Dairy & Eggs', href: '#' }
  ]
};

const paymentIcons = [
  { name: 'Visa', bg: 'bg-blue-600' },
  { name: 'MC', bg: 'bg-red-500' },
  { name: 'PayPal', bg: 'bg-blue-800' },
  { name: 'GPay', bg: 'bg-gray-800' }
];

export const Footer = () => {
  return (
    <footer className="bg-gray-50 border-t border-gray-200" data-testid="footer">
      {/* Main Footer */}
      <div className="container mx-auto px-4 max-w-7xl py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-6">
            <a href="/" className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-primary-main flex items-center justify-center">
                <span className="text-white font-bold text-xl">E</span>
              </div>
              <span className="text-2xl font-bold text-primary-main font-['Manrope']">
                Ekomart
              </span>
            </a>
            
            <p className="text-gray-500 text-sm max-w-sm">
              Your one-stop shop for fresh organic groceries. We deliver quality products right to your doorstep.
            </p>

            {/* Contact Info */}
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center flex-shrink-0">
                  <MapPin size={18} className="text-primary-main" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">258 Daniel Street, 2589</p>
                  <p className="text-sm text-gray-900 font-medium">Berlin, Germany</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center flex-shrink-0">
                  <Phone size={18} className="text-primary-main" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Call us 8:00 AM - 12 PM</p>
                  <a href="tel:+258963158328" className="text-sm text-gray-900 font-medium hover:text-primary-main transition-colors">
                    +258 963 158 3228
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center flex-shrink-0">
                  <MessageCircle size={18} className="text-primary-main" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Live Chat</p>
                  <a href="#" className="text-sm text-gray-900 font-medium hover:text-primary-main transition-colors">
                    Chat With an Expert
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Company Links */}
          <div>
            <h3 className="font-bold text-gray-900 font-['Manrope'] mb-4">Company</h3>
            <ul className="space-y-3">
              {footerLinks.company.map((link, index) => (
                <li key={index}>
                  <a href={link.href} className="footer-link hover:text-primary-main transition-colors">
                    {link.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Help Links */}
          <div>
            <h3 className="font-bold text-gray-900 font-['Manrope'] mb-4">Need Help?</h3>
            <ul className="space-y-3">
              {footerLinks.help.map((link, index) => (
                <li key={index}>
                  <a href={link.href} className="footer-link hover:text-primary-main transition-colors">
                    {link.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories Links */}
          <div>
            <h3 className="font-bold text-gray-900 font-['Manrope'] mb-4">Categories</h3>
            <ul className="space-y-3">
              {footerLinks.categories.map((link, index) => (
                <li key={index}>
                  <a href={link.href} className="footer-link hover:text-primary-main transition-colors">
                    {link.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Footer */}
      <div className="border-t border-gray-200">
        <div className="container mx-auto px-4 max-w-7xl py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-gray-500">
              Copyright 2026 ©<span className="text-primary-main font-medium">Ekomart</span>. All rights reserved.
            </p>

            {/* Social Links */}
            <div className="flex items-center gap-3">
              <a href="#" className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-primary-main hover:text-white transition-colors text-gray-600" data-testid="social-facebook">
                <Facebook size={16} />
              </a>
              <a href="#" className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-primary-main hover:text-white transition-colors text-gray-600" data-testid="social-twitter">
                <Twitter size={16} />
              </a>
              <a href="#" className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-primary-main hover:text-white transition-colors text-gray-600" data-testid="social-instagram">
                <Instagram size={16} />
              </a>
              <a href="#" className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-primary-main hover:text-white transition-colors text-gray-600" data-testid="social-youtube">
                <Youtube size={16} />
              </a>
            </div>

            {/* Payment Methods */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500 mr-2">Payment Accepts:</span>
              {paymentIcons.map((payment, index) => (
                <div
                  key={index}
                  className={`${payment.bg} text-white text-xs font-bold px-3 py-1 rounded`}
                >
                  {payment.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
