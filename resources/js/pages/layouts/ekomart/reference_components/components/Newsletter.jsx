import { useState } from 'react';
import { Mail, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './ui/button';

export const Newsletter = () => {
  const [email, setEmail] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (email) {
      toast.success('Successfully subscribed!', {
        description: 'Thank you for subscribing to our newsletter.'
      });
      setEmail('');
    }
  };

  return (
    <section className="py-16 bg-white" data-testid="newsletter-section">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="newsletter-section relative z-10">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            {/* Content */}
            <div className="space-y-4 relative z-10">
              <span className="inline-block bg-secondary-main/20 text-secondary-main px-4 py-1 rounded-full text-sm font-medium">
                Newsletter
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-white font-['Manrope']">
                Subscribe to get special offers and deals
              </h2>
              <p className="text-white/70">
                Join our mailing list for exclusive discounts, new arrivals, and healthy living tips delivered straight to your inbox.
              </p>
            </div>

            {/* Form */}
            <div className="relative z-10">
              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="w-full pl-12 pr-4 py-4 rounded-full bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-secondary-main"
                    required
                    data-testid="newsletter-email"
                  />
                </div>
                <Button
                  type="submit"
                  className="bg-secondary-main hover:bg-secondary-light text-primary-main font-semibold px-8 py-4 rounded-full flex items-center justify-center gap-2 transition-all hover:gap-3"
                  data-testid="newsletter-submit"
                >
                  Subscribe
                  <ArrowRight size={18} />
                </Button>
              </form>
              
              <p className="text-white/50 text-sm mt-4">
                By subscribing, you agree to our Privacy Policy and consent to receive updates.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
