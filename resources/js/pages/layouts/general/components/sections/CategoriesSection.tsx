import { Link } from '@inertiajs/react';
import { useLayoutSettings } from '@/lib/layout';

export interface Category {
    id: number;
    catname: string;
    catimg: string;
}

interface Props {
    categories: Category[];
    title?: string;
}

export default function CategoriesSection({ categories, title = 'Shop by Category' }: Props) {
    if (categories.length === 0) return null;

    const { containerClass, categoriesScroll } = useLayoutSettings();

    const card = (category: Category) => (
        <div className="bg-card rounded-xl p-4 border border-card-border/60 shadow-sm hover:shadow-md hover:border-card-border transition text-center">
            <div className="w-24 h-24 mx-auto mb-3 rounded-full overflow-hidden bg-muted">
                <img
                    src={category.catimg}
                    alt={category.catname}
                    className="w-full h-full object-cover group-hover:scale-110 transition"
                />
            </div>
            <h3 className="font-semibold text-sm text-foreground line-clamp-2">{category.catname}</h3>
        </div>
    );

    return (
        <section className="py-12">
            <div className={containerClass}>
                <h2 className="text-3xl font-bold mb-8 text-foreground">{title}</h2>
                {categoriesScroll ? (
                    <div className="overflow-x-auto pb-2">
                        <div className="flex gap-4 w-max">
                            {categories.map((category) => (
                                <Link key={category.id} href={`/category/${category.id}`} className="group flex-shrink-0 w-32">
                                    {card(category)}
                                </Link>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
                        {categories.map((category) => (
                            <Link key={category.id} href={`/category/${category.id}`} className="group">
                                {card(category)}
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
