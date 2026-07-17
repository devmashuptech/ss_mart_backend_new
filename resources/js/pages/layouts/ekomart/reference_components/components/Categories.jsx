const categories = [
  {
    id: 1,
    name: 'Fresh Vegetables',
    image: 'https://images.unsplash.com/photo-1765461107744-3834d48e6dd2?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NzR8MHwxfHNlYXJjaHwyfHxmcmVzaCUyMG9yZ2FuaWMlMjB2ZWdldGFibGVzJTIwZnJ1aXRzJTIwbWFya2V0fGVufDB8fHx8MTc3MTY2MjI1N3ww&ixlib=rb-4.1.0&q=85',
    count: 156
  },
  {
    id: 2,
    name: 'Fresh Fruits',
    image: 'https://images.unsplash.com/photo-1605447813584-26aeb3f8e6ae?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NzR8MHwxfHNlYXJjaHwxfHxmcmVzaCUyMG9yZ2FuaWMlMjB2ZWdldGFibGVzJTIwZnJ1aXRzJTIwbWFya2V0fGVufDB8fHx8MTc3MTY2MjI1N3ww&ixlib=rb-4.1.0&q=85',
    count: 98
  },
  {
    id: 3,
    name: 'Bakery & Bread',
    image: 'https://images.pexels.com/photos/30853716/pexels-photo-30853716.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
    count: 64
  },
  {
    id: 4,
    name: 'Meat & Fish',
    image: 'https://images.unsplash.com/photo-1747213051676-12603b90cee4?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwxfHxmcmVzaCUyMGJha2VyeSUyMGJyZWFkJTIwY3JvaXNzYW50JTIwbWVhdCUyMGZpc2h8ZW58MHx8fHwxNzcxNjYyMjU5fDA&ixlib=rb-4.1.0&q=85',
    count: 87
  },
  {
    id: 5,
    name: 'Dairy & Eggs',
    image: 'https://images.pexels.com/photos/12101208/pexels-photo-12101208.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
    count: 45
  },
  {
    id: 6,
    name: 'Beverages',
    image: 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjd8MHwxfHNlYXJjaHwyfHxoZWFsdGh5JTIwYnJlYWtmYXN0JTIwYm93bCUyMHNtb290aGllfGVufDB8fHx8MTc3MTY2MjI2MHww&ixlib=rb-4.1.0&q=85',
    count: 72
  },
  {
    id: 7,
    name: 'Snacks',
    image: 'https://images.pexels.com/photos/11161335/pexels-photo-11161335.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
    count: 120
  },
  {
    id: 8,
    name: 'Organic Foods',
    image: 'https://images.pexels.com/photos/29307618/pexels-photo-29307618.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
    count: 89
  }
];

export const Categories = () => {
  return (
    <section className="py-16 bg-cream" data-testid="categories-section">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 font-['Manrope']">
            Featured Categories
          </h2>
          <p className="text-gray-500 mt-3 max-w-lg mx-auto">
            Browse through our carefully selected categories of fresh and organic products
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-4">
          {categories.map((category) => (
            <a
              key={category.id}
              href="#"
              className="category-card"
              data-testid={`category-${category.id}`}
            >
              <div className="w-16 h-16 rounded-full overflow-hidden bg-gray-100">
                <img
                  src={category.image}
                  alt={category.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <h3 className="font-semibold text-sm text-gray-900 font-['Manrope']">
                  {category.name}
                </h3>
                <p className="text-xs text-gray-500 mt-1">{category.count} items</p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};
