import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Coins, Plus, ArrowDown, ArrowUp, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

interface Transaction {
    id: number;
    type: 'earned' | 'spent' | 'topup';
    amount: number;
    balance_after: number;
    service_type: string;
    description: string;
    created_at: string;
    metadata?: Record<string, unknown>;
}

interface Props {
    balance: number;
    transactions: Transaction[];
    isLowBalance: boolean;
}

export default function Index({ balance, transactions, isLowBalance }: Props) {
    const getTypeColor = (type: string) => {
        switch (type) {
            case 'earned':
                return 'bg-green-100 text-green-800';
            case 'topup':
                return 'bg-blue-100 text-blue-800';
            case 'spent':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    const getTypeIcon = (type: string, amount: number) => {
        if (amount > 0) {
            return <ArrowUp className="h-4 w-4 text-green-600" />;
        }
        return <ArrowDown className="h-4 w-4 text-red-600" />;
    };

    return (
        <AppLayout>
            <Head title="Credits" />

            <div className="py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="mb-6 flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900">Credits</h2>
                            <p className="mt-1 text-sm text-gray-600">Manage your credit balance and history</p>
                        </div>
                        <Link href="/admin/credits/topup">
                            <Button>
                                <Plus className="mr-2 h-4 w-4" />
                                Top-up Credits
                            </Button>
                        </Link>
                    </div>

                    {isLowBalance && (
                        <Alert className="mb-6 border-yellow-200 bg-yellow-50">
                            <AlertCircle className="h-4 w-4 text-yellow-600" />
                            <AlertDescription className="text-yellow-800">
                                Your credit balance is low. Top-up now to continue using services without interruption.
                            </AlertDescription>
                        </Alert>
                    )}

                    <Card className="mb-6">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Coins className="h-5 w-5 text-yellow-600" />
                                Current Balance
                            </CardTitle>
                            <CardDescription>Available credits for services</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-baseline gap-2">
                                <span className="text-4xl font-bold text-gray-900">{balance}</span>
                                <span className="text-lg text-gray-500">credits</span>
                                <span className="ml-2 text-sm text-gray-500">
                                    (≈ ₹{(balance * 0.25).toFixed(2)} value)
                                </span>
                            </div>
                            <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
                                <div>
                                    <p className="text-gray-500">OTP Cost</p>
                                    <p className="font-medium">1 credit (₹0.25)</p>
                                </div>
                                <div>
                                    <p className="text-gray-500">WhatsApp Cost</p>
                                    <p className="font-medium">4 credits (₹1.00)</p>
                                </div>
                                <div>
                                    <p className="text-gray-500">AI Image Cost</p>
                                    <p className="font-medium">8 credits (₹2.00)</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Transaction History</CardTitle>
                            <CardDescription>Recent credit transactions</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {transactions.length === 0 ? (
                                <div className="text-center py-12">
                                    <p className="text-gray-500">No transactions yet</p>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Date</TableHead>
                                            <TableHead>Description</TableHead>
                                            <TableHead>Type</TableHead>
                                            <TableHead>Service</TableHead>
                                            <TableHead className="text-right">Amount</TableHead>
                                            <TableHead className="text-right">Balance After</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {transactions.map((transaction) => (
                                            <TableRow key={transaction.id}>
                                                <TableCell className="whitespace-nowrap">
                                                    {format(new Date(transaction.created_at), 'MMM dd, yyyy HH:mm')}
                                                </TableCell>
                                                <TableCell>{transaction.description}</TableCell>
                                                <TableCell>
                                                    <Badge className={getTypeColor(transaction.type)}>
                                                        <span className="flex items-center gap-1">
                                                            {getTypeIcon(transaction.type, transaction.amount)}
                                                            {transaction.type.toUpperCase()}
                                                        </span>
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <span className="capitalize">{transaction.service_type}</span>
                                                    {transaction.metadata?.custom_credentials && (
                                                        <span className="ml-1.5 inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-800">
                                                            Own MSG91
                                                        </span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <span className={
                                                        transaction.amount > 0
                                                            ? 'text-green-600 font-medium'
                                                            : transaction.amount < 0
                                                                ? 'text-red-600 font-medium'
                                                                : 'text-muted-foreground font-medium'
                                                    }>
                                                        {transaction.amount > 0 ? '+' : ''}{transaction.amount}
                                                        {transaction.amount === 0 && (
                                                            <span className="ml-1 text-[10px] font-normal">(free)</span>
                                                        )}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-right font-medium">
                                                    {transaction.balance_after}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
