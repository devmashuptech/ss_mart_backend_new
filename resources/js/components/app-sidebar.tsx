import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import type { NavGroup, NavItem, SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import {
    LayoutGrid,
    ShoppingCart,
    Package,
    FolderTree,
    Users,
    UserCog,
    Image,
    MapPin,
    Settings,
    CreditCard,
    Coins,
    FileText,
    RotateCcw,
    Tag,
    Monitor,
    Bookmark,
    Sliders,
    BellRing,
    LayoutTemplate,
    Megaphone,
    Bell,
    Boxes,
    Gift,
    Ticket,
    Star,
    Share2,
    Building2,
    ClipboardList,
    CornerUpLeft,
    Wallet,
    BookOpen,
    Receipt,
    BookMarked,
    BarChart2,
    TrendingUp,
    Percent,
    PiggyBank,
    ArrowDownUp,
    Users2,
    Landmark,
    LayoutDashboard,
    ShieldCheck,
    RefreshCw,
    Warehouse,
    Truck,
    FileCheck,
    Banknote,
    AlertTriangle,
    CalendarDays,
    Headphones,
} from 'lucide-react';
import AppLogo from './app-logo';

const navGroups: NavGroup[] = [
    {
        label: 'Overview',
        items: [
            {
                title: 'Dashboard',
                href: '/admin/dashboard',
                icon: LayoutGrid,
            },
        ],
    },
    {
        label: 'Store',
        items: [
            {
                title: 'POS',
                href: '/admin/pos',
                icon: Monitor,
            },
            {
                title: 'Orders',
                href: '/admin/orders',
                icon: ShoppingCart,
            },
            {
                title: 'Returns',
                href: '/admin/returns',
                icon: RotateCcw,
            },
            {
                title: 'Products',
                href: '/admin/products',
                icon: Package,
            },
            {
                title: 'Brands',
                href: '/admin/brands',
                icon: Bookmark,
            },
            {
                title: 'Attributes',
                href: '/admin/product-attributes',
                icon: Sliders,
            },
            {
                title: 'Categories',
                href: '/admin/categories',
                icon: FolderTree,
            },
            {
                title: 'Deals',
                href: '/admin/deals',
                icon: Tag,
            },
            {
                title: 'Customers',
                href: '/admin/customers',
                icon: Users,
            },
            {
                title: 'Store Users',
                href: '/admin/store-users',
                icon: UserCog,
            },
        ],
    },
    {
        label: 'Delivery',
        items: [
            {
                title: 'Delivery Criteria',
                href: '/admin/delivery-criteria',
                icon: MapPin,
            },
            {
                title: 'Rider Delivery',
                href: '/admin/rider-delivery',
                icon: Truck,
                moduleKey: 'delivery_partner',
            },
            {
                title: 'Rider Settlements',
                href: '/admin/rider-settlements',
                icon: Banknote,
                moduleKey: 'delivery_partner',
            },
            {
                title: 'Delivery Issues',
                href: '/admin/delivery-issues',
                icon: AlertTriangle,
                moduleKey: 'delivery_partner',
            },
            {
                title: 'Rider Attendance',
                href: '/admin/rider-attendance',
                icon: CalendarDays,
                moduleKey: 'delivery_partner',
            },
            {
                title: 'Rider Contact Us',
                href: '/admin/rider-contact',
                icon: Headphones,
                moduleKey: 'delivery_partner',
            },
            {
                title: 'Courier Services',
                href: '/admin/courier-services',
                icon: Truck,
            },
            {
                title: 'Rider Details',
                href: '/admin/delivery-documents',
                icon: FileCheck,
                moduleKey: 'delivery_partner',
            },
            {
                title: 'Delivery Pincodes',
                href: '/admin/delivery-pincodes',
                icon: MapPin,
            },
            {
                title: 'Delivery States',
                href: '/admin/delivery-states',
                icon: MapPin,
            },
        ],
    },
    {
        label: 'Content',
        items: [
            {
                title: 'Banners',
                href: '/admin/banners',
                icon: Image,
            },
        ],
    },
    {
        label: 'Communication',
        items: [
            {
                title: 'Message Settings',
                href: '/admin/message-settings',
                icon: BellRing,
            },
            {
                title: 'WA Templates',
                href: '/admin/whatsapp-templates',
                icon: LayoutTemplate,
            },
            {
                title: 'WA Campaign',
                href: '/admin/whatsapp-campaign',
                icon: Megaphone,
            },
            {
                title: 'Push Notifications',
                href: '/admin/push-notifications',
                icon: Bell,
            },
        ],
    },
    {
        label: 'Configuration',
        items: [
            {
                title: 'Web Settings',
                href: '/admin/web-settings',
                icon: FileText,
            },
            {
                title: 'Bill Templates',
                href: '/admin/bill-templates',
                icon: LayoutTemplate,
            },
            {
                title: 'Site Config',
                href: '/admin/site-config',
                icon: Sliders,
            },
            {
                title: 'Layouts',
                href: '/admin/layouts',
                icon: LayoutDashboard,
            },
            {
                title: 'Settings',
                href: '/admin/settings',
                icon: Settings,
            },
        ],
    },
    {
        label: 'Billing',
        items: [
            {
                title: 'Credits',
                href: '/admin/credits',
                icon: Coins,
            },
            {
                title: 'Top-up Credits',
                href: '/admin/credits/topup',
                icon: Coins,
            },
            {
                title: 'Subscribe',
                href: '/admin/subscribe',
                icon: CreditCard,
            },
            {
                title: 'My Subscription',
                href: '/admin/my-subscription',
                icon: CreditCard,
            },
        ],
    },
    {
        label: 'E-Commerce Modules',
        items: [
            {
                title: 'Inventory',
                href: '/admin/inventory',
                icon: Boxes,
            },
            {
                title: 'Warehouses',
                href: '/admin/warehouses',
                icon: Warehouse,
            },
            {
                title: 'Loyalty & Rewards',
                href: '/admin/loyalty',
                icon: Gift,
            },
            {
                title: 'Coupons',
                href: '/admin/coupons',
                icon: Ticket,
            },
            {
                title: 'Reviews',
                href: '/admin/reviews',
                icon: Star,
            },
            {
                title: 'Referral / Affiliate',
                href: '/admin/referral',
                icon: Share2,
            },
        ],
    },
    {
        label: 'Business / ERP',
        items: [
            {
                title: 'Parties & Suppliers',
                href: '/admin/parties',
                icon: Building2,
            },
            {
                title: 'Purchases',
                href: '/admin/purchases',
                icon: ClipboardList,
            },
            {
                title: 'Purchase Returns',
                href: '/admin/purchases/returns',
                icon: CornerUpLeft,
            },
            {
                title: 'Expenses',
                href: '/admin/expenses',
                icon: Wallet,
            },
            {
                title: 'Customer Dues',
                href: '/admin/customer-dues',
                icon: BookOpen,
            },
            {
                title: 'GST Rates',
                href: '/admin/gst',
                icon: Percent,
            },
            {
                title: 'Cash Book',
                href: '/admin/cash-book',
                icon: BookMarked,
            },
        ],
    },
    {
        label: 'Reports',
        items: [
            {
                title: 'Business Dashboard',
                href: '/admin/reports/dashboard',
                icon: LayoutDashboard,
            },
            {
                title: 'Sales Report',
                href: '/admin/reports/sales',
                icon: BarChart2,
            },
            {
                title: 'Purchase Report',
                href: '/admin/reports/purchases',
                icon: Receipt,
            },
            {
                title: 'Sale Returns',
                href: '/admin/reports/sale-returns',
                icon: RotateCcw,
            },
            {
                title: 'Purchase Returns',
                href: '/admin/reports/purchase-returns',
                icon: CornerUpLeft,
            },
            {
                title: 'Stock Report',
                href: '/admin/reports/stock',
                icon: Boxes,
            },
            {
                title: 'Expense Report',
                href: '/admin/reports/expenses',
                icon: Wallet,
            },
            {
                title: 'Profit & Loss',
                href: '/admin/reports/profit-loss',
                icon: TrendingUp,
            },
            {
                title: 'GST Report',
                href: '/admin/reports/gst',
                icon: Percent,
            },
            {
                title: 'Customer Ledger',
                href: '/admin/reports/customer-ledger',
                icon: Users2,
            },
            {
                title: 'Supplier Ledger',
                href: '/admin/reports/supplier-ledger',
                icon: Landmark,
            },
            {
                title: 'Affiliate Report',
                href: '/admin/reports/affiliate',
                icon: Share2,
            },
        ],
    },
];

const footerNavItems: NavItem[] = [];

function filterNavGroups(groups: NavGroup[], enabledModules: string[] | null): NavGroup[] {
    if (enabledModules === null) {
        return groups;
    }

    return groups
        .map((group) => ({
            ...group,
            items: group.items.filter(
                (item) => !item.moduleKey || enabledModules.includes(item.moduleKey),
            ),
        }))
        .filter((group) => group.items.length > 0);
}

export function AppSidebar() {
    const { auth, subscriptionModules } = usePage<SharedData>().props;
    const isSuperAdmin = Boolean((auth.user as Record<string, unknown>)?.is_super_admin);

    const superAdminGroups: NavGroup[] = isSuperAdmin
        ? [
            {
                label: 'Super Admin',
                items: [
                    {
                        title: 'Stores',
                        href: '/admin/stores',
                        icon: ShieldCheck,
                    },
                    {
                        title: 'Super Admin Users',
                        href: '/admin/super-admin-users',
                        icon: Users2,
                    },
                    {
                        title: 'Subscription Plans',
                        href: '/admin/subscription-plans',
                        icon: CreditCard,
                    },
                    {
                        title: 'All Subscriptions',
                        href: '/admin/subscriptions',
                        icon: ClipboardList,
                    },
                    {
                        title: 'Subscribe / Renew Store',
                        href: '/admin/subscribe',
                        icon: RefreshCw,
                    },
                ],
            },
        ]
        : [];

    const allGroups = filterNavGroups([...superAdminGroups, ...navGroups], subscriptionModules ?? null);

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/admin/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain groups={allGroups} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
