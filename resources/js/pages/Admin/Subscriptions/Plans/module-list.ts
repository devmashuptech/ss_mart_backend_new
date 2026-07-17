export interface ModuleItem {
    key: string;
    label: string;
    required?: boolean;
    description?: string;
}

export interface ModuleGroup {
    group: string;
    required?: boolean; // if true, every item in the group is required
    items: ModuleItem[];
}

export const MODULE_GROUPS: ModuleGroup[] = [
    {
        group: 'Core',
        required: true,
        items: [
            { key: 'dashboard', label: 'Dashboard', required: true },
            { key: 'products', label: 'Products', required: true },
            { key: 'orders', label: 'Orders', required: true },
            { key: 'customers', label: 'Customers', required: true },
            { key: 'returns', label: 'Returns', required: true },
            { key: 'credits', label: 'Credits System', required: true },
        ],
    },
    {
        group: 'Catalog',
        required: true,
        items: [
            { key: 'categories', label: 'Categories', required: true },
            { key: 'brands', label: 'Brands', required: true },
            { key: 'banners', label: 'Banners', required: true },
            { key: 'deals', label: 'Deals', required: true },
        ],
    },
    {
        group: 'Delivery',
        required: true,
        items: [
            { key: 'delivery_areas', label: 'Delivery Areas', required: true },
            { key: 'time_slots', label: 'Time Slots', required: true },
            { key: 'delivery_tracking', label: 'Delivery Tracking' },
            {
                key: 'delivery_partner',
                label: 'Delivery Partner (Rider App)',
                description: 'Rider delivery, live tracking, custom per-km charges, and the Delivery Daddy app. Unchecking hides these features and turns off custom delivery mode.',
            },
        ],
    },
    {
        group: 'Advanced',
        items: [
            { key: 'pos', label: 'Point of Sale (POS)' },
            { key: 'product_variants', label: 'Product Variants' },
            { key: 'product_import', label: 'Product Import' },
            { key: 'product_ai', label: 'AI Product Tools' },
            { key: 'popularity_stats', label: 'Popularity Stats' },
            { key: 'inventory', label: 'Inventory Management' },
            { key: 'reviews', label: 'Product Reviews' },
            { key: 'bill_templates', label: 'Bill Templates' },
        ],
    },
    {
        group: 'Finance',
        items: [
            { key: 'purchases', label: 'Purchases' },
            { key: 'parties', label: 'Parties / Suppliers' },
            { key: 'expenses', label: 'Expenses' },
            { key: 'cash_book', label: 'Cash Book' },
            { key: 'gst', label: 'GST Management' },
            { key: 'customer_dues', label: 'Customer Dues' },
        ],
    },
    {
        group: 'Marketing',
        items: [
            { key: 'coupons', label: 'Coupons' },
            { key: 'loyalty', label: 'Loyalty Program' },
            { key: 'referral', label: 'Referral Program' },
        ],
    },
    {
        group: 'Reports',
        items: [
            { key: 'reports', label: 'Reports & Analytics' },
        ],
    },
    {
        // NOTE: Basic OTP and order notification messages (sent via MSG91 ENV credentials)
        // are always active regardless of which Communication modules are selected.
        // These modules only gate the Admin UI features.
        group: 'Communication',
        items: [
            { key: 'whatsapp_campaigns', label: 'WhatsApp Campaigns' },
            { key: 'whatsapp_templates', label: 'WhatsApp Templates' },
            { key: 'push_notifications', label: 'Push Notifications' },
            // message_settings is required so admins can always manage MSG91 credentials
            { key: 'message_settings', label: 'Message Settings', required: true },
        ],
    },
    {
        group: 'Configuration',
        required: true,
        items: [
            { key: 'settings', label: 'General Settings', required: true },
            { key: 'theme', label: 'Theme Customization', required: true },
            { key: 'site_config', label: 'Site Config', required: true },
            { key: 'web_settings', label: 'Web Settings', required: true },
            { key: 'store_users', label: 'Store Users', required: true },
            { key: 'layouts', label: 'Layout Manager' },
        ],
    },
];

export const ALL_MODULE_KEYS = MODULE_GROUPS.flatMap((g) => g.items.map((i) => i.key));

export const REQUIRED_MODULE_KEYS = MODULE_GROUPS.flatMap((g) =>
    g.items.filter((i) => i.required).map((i) => i.key),
);
