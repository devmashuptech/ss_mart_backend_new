import { ArrowRight, Calendar } from 'lucide-react';

const blogPosts = [
  {
    id: 1,
    title: 'The Ultimate Guide to Organic Eating',
    category: 'Healthy Living',
    date: '15 Jan, 2026',
    image: 'https://images.pexels.com/photos/6994261/pexels-photo-6994261.jpeg?auto=compress&cs=tinysrgb&w=600',
    excerpt: 'Discover the benefits of organic food and how to incorporate it into your daily diet.'
  },
  {
    id: 2,
    title: '10 Superfoods You Should Be Eating',
    category: 'Nutrition Tips',
    date: '12 Jan, 2026',
    image: 'https://images.unsplash.com/photo-1672075805815-7cfb52f02e3f?crop=entropy&cs=srgb&fm=jpg&w=600',
    excerpt: 'Boost your health with these powerful superfoods packed with essential nutrients.'
  },
  {
    id: 3,
    title: 'Seasonal Produce Guide: Winter Edition',
    category: 'Food Guide',
    date: '10 Jan, 2026',
    image: 'https://images.unsplash.com/photo-1605447813584-26aeb3f8e6ae?crop=entropy&cs=srgb&fm=jpg&w=600',
    excerpt: 'Make the most of winter vegetables and fruits with our comprehensive guide.'
  }
];

export const BlogSection = () => {
  return (
    <section className="py-16 bg-cream" data-testid="blog-section">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 font-['Manrope']">
            Latest Blog Post Insights
          </h2>
          <p className="text-gray-500 mt-3 max-w-lg mx-auto">
            Stay updated with our latest articles on healthy eating and lifestyle
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {blogPosts.map((post) => (
            <article
              key={post.id}
              className="bg-white rounded-2xl overflow-hidden hover:shadow-xl transition-all duration-300 group"
              data-testid={`blog-post-${post.id}`}
            >
              {/* Image */}
              <div className="aspect-[16/10] overflow-hidden">
                <img
                  src={post.image}
                  alt={post.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>

              {/* Content */}
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-primary-main font-medium">{post.category}</span>
                  <span className="flex items-center gap-1 text-gray-400">
                    <Calendar size={14} />
                    {post.date}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-gray-900 font-['Manrope'] group-hover:text-primary-main transition-colors line-clamp-2">
                  {post.title}
                </h3>

                <p className="text-gray-500 text-sm line-clamp-2">
                  {post.excerpt}
                </p>

                <a
                  href="#"
                  className="inline-flex items-center gap-2 text-primary-main font-semibold text-sm group-hover:gap-3 transition-all"
                >
                  Read More
                  <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
