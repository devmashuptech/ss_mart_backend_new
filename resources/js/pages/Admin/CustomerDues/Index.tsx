import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Users, Search, BookOpen, CreditCard, FileText, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Customer Dues', href: '/admin/customer-dues' }];

interface Customer {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    customer_ledger: Array<{ balance: number }>;
}

export default function CustomerDuesIndex({
    customers,
    filters,
}: {
    customers: { data: Customer[]; current_page: number; last_page: number; total: number };
    filters: { search?: string };
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const applyFilters = (extra: Record<string, any> = {}) => {
        router.get('/admin/customer-dues', { search: search || undefined, ...extra }, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Customer Dues" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Customer Dues & Credit</h1>
                        <p className="text-muted-foreground mt-2">View outstanding balances and credit for each customer</p>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <CardTitle>All Customers</CardTitle>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Search customer name, phone..." className="pl-8" value={search}
                                        onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && applyFilters()} />
                                </div>
                                <Button variant="outline" onClick={() => applyFilters()}>Search</Button>
                                <Button variant="outline" size="icon" onClick={() => router.reload()}><RefreshCw className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Customer</TableHead>
                                        <TableHead>Contact</TableHead>
                                        <TableHead>Outstanding Balance</TableHead>
                                        <TableHead className="w-[120px]">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {customers.data.length === 0 ? (
                                        <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">No customers with ledger entries found.</TableCell></TableRow>
                                    ) : customers.data.map(c => {
                                        const balance = c.customer_ledger?.[0]?.balance ?? 0;
                                        return (
                                            <TableRow key={c.id}>
                                                <TableCell className="font-medium">{c.name}</TableCell>
                                                <TableCell className="text-muted-foreground">
                                                    <div>{c.email}</div>
                                                    <div className="text-xs">{c.phone}</div>
                                                </TableCell>
                                                <TableCell>
                                                    <span className={`font-semibold ${balance > 0 ? 'text-red-600' : balance < 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                                                        ₹{Math.abs(balance).toLocaleString()}
                                                        {balance !== 0 && <span className="text-xs ml-1">{balance > 0 ? '(Due)' : '(Credit)'}</span>}
                                                    </span>
                                                </TableCell>
                                                <TableCell>
                                                    <Button size="sm" variant="outline" onClick={() => router.visit(`/admin/customer-dues/${c.id}`)}>
                                                        <BookOpen className="h-3 w-3 mr-1" />Statement
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{customers.total} total customers — Page {customers.current_page} of {customers.last_page}</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: 1 })} disabled={customers.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: customers.current_page - 1 })} disabled={customers.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {customers.current_page} of {customers.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: customers.current_page + 1 })} disabled={customers.current_page >= customers.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: customers.last_page })} disabled={customers.current_page >= customers.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
