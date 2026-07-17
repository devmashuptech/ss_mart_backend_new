import React from 'react';
import { Head, Link } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { Gift, Wallet, ArrowLeft, RefreshCw } from 'lucide-react';

interface LoyaltyTransaction {
    id: number;
    type: 'earned' | 'redeemed' | 'expired';
    points: number;
    balance_after: number;
    event: string | null;
    notes: string | null;
    created_at: string;
    expires_at: string | null;
}

interface LoyaltyPageProps {
    cartCount: number;
    loyalty_balance: number;
    total_earned: number;
    total_redeemed: number;
    loyalty_transactions: {
        data: LoyaltyTransaction[];
        current_page: number;
        last_page: number;
        total: number;
    };
    advance_balance: number;
    advance_transactions: {
        data: Array<{
            id: number;
            type: string;
            debit: string;
            credit: string;
            balance: string;
            description: string | null;
            transaction_date: string;
        }>;
        total: number;
    };
    loyalty_rupee_value: number;
}

export default function LoyaltyWallet({
    cartCount,
    loyalty_balance,
    total_earned,
    total_redeemed,
    loyalty_transactions,
    advance_balance,
    advance_transactions,
    loyalty_rupee_value,
}: LoyaltyPageProps) {
    return (
        <>
            <Head title="Loyalty & Wallet" />
            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                <main className="grow container mx-auto px-4 py-8 max-w-3xl">
                    <Link href="/customer/profile" className="inline-flex items-center text-primary hover:text-primary/80 mb-6">
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Back to Profile
                    </Link>

                    <h1 className="text-2xl font-bold text-foreground mb-6">Loyalty & Wallet</h1>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                        {/* Loyalty Points Card */}
                        <div className="bg-linear-to-br from-amber-400 to-orange-500 text-white rounded-xl p-6 shadow">
                            <div className="flex items-center gap-2 mb-2 opacity-90">
                                <Gift className="h-5 w-5" />
                                <span className="font-medium text-sm">Loyalty Points</span>
                            </div>
                            <p className="text-4xl font-bold">{loyalty_balance.toFixed(0)}</p>
                            <p className="text-sm opacity-80 mt-1">
                                Worth ₹{(loyalty_balance * loyalty_rupee_value).toFixed(2)} at checkout
                            </p>
                            <div className="flex gap-4 mt-4 text-xs opacity-80">
                                <span>Earned: {total_earned.toFixed(0)}</span>
                                <span>Redeemed: {total_redeemed.toFixed(0)}</span>
                            </div>
                        </div>

                        {/* Advance / Wallet Balance Card */}
                        <div className="bg-linear-to-br from-blue-500 to-indigo-600 text-white rounded-xl p-6 shadow">
                            <div className="flex items-center gap-2 mb-2 opacity-90">
                                <Wallet className="h-5 w-5" />
                                <span className="font-medium text-sm">Wallet Balance</span>
                            </div>
                            <p className="text-4xl font-bold">₹{parseFloat(advance_balance as any).toFixed(2)}</p>
                            <p className="text-sm opacity-80 mt-1">
                                Use at checkout to pay less
                            </p>
                        </div>
                    </div>

                    {/* Loyalty Transactions */}
                    <div className="bg-card rounded-xl border shadow-sm p-6 mb-6">
                        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                            <Gift className="h-5 w-5 text-amber-500" />
                            Points History
                        </h2>
                        {loyalty_transactions.data.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No transactions yet. Earn points on your first order!</p>
                        ) : (
                            <div className="space-y-3">
                                {loyalty_transactions.data.map(t => (
                                    <div key={t.id} className="flex items-start justify-between py-2 border-b border-border last:border-0">
                                        <div>
                                            <p className="text-sm font-medium text-foreground capitalize">
                                                {t.type === 'earned' ? '+ ' : '− '}
                                                {t.points.toFixed(0)} pts
                                                {t.event ? <span className="text-xs text-muted-foreground ml-1">({t.event.replace(/_/g, ' ')})</span> : null}
                                            </p>
                                            {t.notes && <p className="text-xs text-muted-foreground">{t.notes}</p>}
                                            {t.expires_at && t.type === 'earned' && (
                                                <p className="text-xs text-amber-600">Expires: {new Date(t.expires_at).toLocaleDateString('en-IN')}</p>
                                            )}
                                        </div>
                                        <div className="text-right">
                                            <p className={`text-sm font-semibold ${t.type === 'earned' ? 'text-green-600' : 'text-red-500'}`}>
                                                {t.type === 'earned' ? '+' : '−'}{t.points.toFixed(0)}
                                            </p>
                                            <p className="text-xs text-muted-foreground">Bal: {t.balance_after.toFixed(0)}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {new Date(t.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Wallet Transactions */}
                    {advance_transactions.total > 0 && (
                        <div className="bg-card rounded-xl border shadow-sm p-6">
                            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                                <Wallet className="h-5 w-5 text-blue-500" />
                                Wallet History
                            </h2>
                            <div className="space-y-3">
                                {advance_transactions.data.map(t => {
                                    const isRefund = t.type === 'refund';
                                    return (
                                        <div
                                            key={t.id}
                                            className={`flex items-start justify-between py-2 border-b border-border last:border-0 ${isRefund ? 'bg-green-50 -mx-2 px-2 rounded-md' : ''}`}
                                        >
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    {isRefund && (
                                                        <RefreshCw className="h-3.5 w-3.5 text-green-600" />
                                                    )}
                                                    <p className="text-sm font-medium text-foreground capitalize">
                                                        {isRefund ? 'Refund credited' : t.type.replace(/_/g, ' ')}
                                                    </p>
                                                    {isRefund && (
                                                        <span className="text-xs font-semibold bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                                                            Refund
                                                        </span>
                                                    )}
                                                </div>
                                                {t.description && <p className="text-xs text-muted-foreground">{t.description}</p>}
                                            </div>
                                            <div className="text-right">
                                                {parseFloat(t.credit) > 0 && (
                                                    <p className={`text-sm font-semibold ${isRefund ? 'text-green-600' : 'text-green-600'}`}>
                                                        +₹{parseFloat(t.credit).toFixed(2)}
                                                    </p>
                                                )}
                                                {parseFloat(t.debit) > 0 && (
                                                    <p className="text-sm font-semibold text-red-500">−₹{parseFloat(t.debit).toFixed(2)}</p>
                                                )}
                                                <p className="text-xs text-muted-foreground">Bal: ₹{parseFloat(t.balance).toFixed(2)}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {new Date(t.transaction_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </main>

                <Footer />
            </div>
        </>
    );
}
