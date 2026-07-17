import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavGroup } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';

export function NavMain({ groups = [] }: { groups: NavGroup[] }) {
    const { isCurrentUrl } = useCurrentUrl();
    const { url } = usePage();

    // Accordion: only one group open at a time
    const getActiveLabel = () =>
        groups.find((group) =>
            group.items.some((item) => url === item.href || url.startsWith(item.href + '/')),
        )?.label ?? groups[0]?.label ?? null;

    const [openLabel, setOpenLabel] = useState<string | null>(getActiveLabel);

    const toggleGroup = (label: string) => {
        setOpenLabel((prev) => (prev === label ? null : label));
    };

    useEffect(() => {
        // Open the group that contains the active item
        const active = getActiveLabel();
        if (active) setOpenLabel(active);

        // Scroll active item to center after a short delay (allow collapsible to animate open)
        const timer = setTimeout(() => {
            const activeItem = document.querySelector<HTMLElement>(
                '[data-sidebar="menu-button"][data-active="true"]',
            );
            if (activeItem) {
                activeItem.scrollIntoView({ block: 'center', behavior: 'smooth' });
            }
        }, 150);
        return () => clearTimeout(timer);
    }, [url]);

    return (
        <>
            {groups.map((group) => (
                <Collapsible
                    key={group.label}
                    open={openLabel === group.label}
                    onOpenChange={() => toggleGroup(group.label)}
                    className="group/collapsible"
                >
                    <SidebarGroup className="px-2 py-0">
                        <SidebarGroupLabel asChild>
                            <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between hover:text-sidebar-foreground">
                                {group.label}
                                <ChevronDown className="h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
                            </CollapsibleTrigger>
                        </SidebarGroupLabel>
                        <CollapsibleContent>
                            <SidebarMenu>
                                {group.items.map((item) => (
                                    <SidebarMenuItem key={item.title}>
                                        <SidebarMenuButton
                                            asChild
                                            isActive={isCurrentUrl(item.href)}
                                            tooltip={{ children: item.title }}
                                        >
                                            <Link href={item.href} prefetch>
                                                {item.icon && <item.icon />}
                                                <span>{item.title}</span>
                                            </Link>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </CollapsibleContent>
                    </SidebarGroup>
                </Collapsible>
            ))}
        </>
    );
}
