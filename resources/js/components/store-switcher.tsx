import { useState, useRef, useEffect } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Building2, ChevronDown, Check, Search, X } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SharedData, SuperAdminStore } from '@/types';
import { cn } from '@/lib/utils';

export function StoreSwitcher() {
    const { superAdminStores, superAdminActiveStoreId } = usePage<SharedData>().props;
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    // Focus search input when dropdown opens
    useEffect(() => {
        if (open) {
            setTimeout(() => inputRef.current?.focus(), 50);
        } else {
            setQuery('');
        }
    }, [open]);

    if (!superAdminStores || superAdminStores.length === 0) return null;

    // Store 1 is always the default — shown with its real name, never a fake label
    const defaultStore = superAdminStores.find((s: SuperAdminStore) => s.id === 1);

    const activeStore = superAdminActiveStoreId
        ? superAdminStores.find((s: SuperAdminStore) => s.id === superAdminActiveStoreId)
        : defaultStore;

    const filtered = query.trim()
        ? superAdminStores.filter((s: SuperAdminStore) =>
            s.name.toLowerCase().includes(query.toLowerCase()),
        )
        : superAdminStores;

    function selectStore(storeId: number) {
        setOpen(false);
        if (storeId === 1) {
            // Store 1 is the default — just clear any override
            router.post('/admin/switch-store/clear', {}, { preserveScroll: true });
        } else {
            router.post('/admin/switch-store', { store_id: storeId }, { preserveScroll: true });
        }
    }

    function clearStore() {
        setOpen(false);
        router.post('/admin/switch-store/clear', {}, { preserveScroll: true });
    }

    return (
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger asChild>
                <button
                    className={cn(
                        'flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors',
                        activeStore
                            ? 'border-amber-400 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-400 dark:hover:bg-amber-900/50'
                            : 'border-sidebar-border/50 bg-background hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                    )}
                    title={activeStore ? `Managing: ${activeStore.name}` : 'Switch store'}
                >
                    <Building2 className="h-4 w-4 shrink-0" />
                    <span className="max-w-30 truncate font-medium">
                        {activeStore?.name ?? '…'}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
                </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-64 p-0" sideOffset={8}>
                {/* Search */}
                <div className="flex items-center gap-2 border-b px-3 py-2">
                    <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <input
                        ref={inputRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search stores…"
                        className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    />
                    {query && (
                        <button onClick={() => setQuery('')} className="text-muted-foreground hover:text-foreground">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>

                {/* Store list — store 1 is the default; selecting it clears the override */}
                <div className="max-h-64 overflow-y-auto py-1">
                    {filtered.length === 0 && (
                        <p className="px-3 py-4 text-center text-sm text-muted-foreground">No stores found</p>
                    )}

                    {filtered.map((s: SuperAdminStore) => (
                        <button
                            key={s.id}
                            onClick={() => selectStore(s.id)}
                            className={cn(
                                'flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                                activeStore?.id === s.id && 'font-medium',
                            )}
                        >
                            <Check
                                className={cn(
                                    'h-3.5 w-3.5 shrink-0',
                                    activeStore?.id === s.id ? 'opacity-100' : 'opacity-0',
                                )}
                            />
                            <span className="truncate">{s.name}</span>
                            {!s.is_active && (
                                <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">inactive</span>
                            )}
                        </button>
                    ))}
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
