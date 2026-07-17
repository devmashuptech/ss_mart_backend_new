import axios from 'axios';
import { Star } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

type RiderRatingData = {
    can_rate: boolean;
    rating: number | null;
    comment?: string | null;
    rated_at?: string | null;
    rider_name?: string | null;
    rider_average_rating?: number | null;
    rider_ratings_count?: number;
};

type Props = {
    orderId: number;
    orderStatus: string;
    fulfillmentType?: string | null;
};

export default function RiderRatingCard({ orderId, orderStatus, fulfillmentType }: Props) {
    const [data, setData] = useState<RiderRatingData | null>(null);
    const [selectedRating, setSelectedRating] = useState(0);
    const [comment, setComment] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isDelivered = ['DELIVERED', 'COMPLETED'].includes(orderStatus.toUpperCase());
    const isRiderOrder = (fulfillmentType ?? 'courier').toLowerCase() === 'rider';

    const loadRating = useCallback(async () => {
        if (!isDelivered || !isRiderOrder) {
            setData(null);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const response = await axios.get(`/api/orders/${orderId}/rider-rating`);
            const payload = response.data?.data;
            setData(payload ?? null);
            if (payload?.rating) {
                setSelectedRating(Number(payload.rating));
            }
            if (payload?.comment) {
                setComment(String(payload.comment));
            }
        } catch {
            setData(null);
        } finally {
            setLoading(false);
        }
    }, [isDelivered, isRiderOrder, orderId]);

    useEffect(() => {
        void loadRating();
    }, [loadRating]);

    const submitRating = async () => {
        if (selectedRating < 1 || submitting) return;

        setSubmitting(true);
        setError(null);
        try {
            const response = await axios.post(`/api/orders/${orderId}/rider-rating`, {
                rating: selectedRating,
                comment: comment.trim() || undefined,
            });
            setData(response.data?.data ?? null);
        } catch (err: unknown) {
            const message =
                axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object'
                    ? String((err.response.data as { message?: string }).message ?? 'Unable to submit rating.')
                    : 'Unable to submit rating.';
            setError(message);
        } finally {
            setSubmitting(false);
        }
    };

    if (!isDelivered || !isRiderOrder || loading || !data) {
        return null;
    }

    const riderName = data.rider_name?.trim() || 'Delivery partner';
    const submittedRating = data.rating && data.rating > 0 ? data.rating : null;
    const showForm = data.can_rate && !submittedRating;

    return (
        <div className="mt-4 rounded-xl border bg-card p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2">
                <Star className="h-5 w-5 text-amber-500" />
                <h4 className="text-base font-bold text-foreground">
                    {showForm ? 'Rate your delivery' : 'Delivery rating'}
                </h4>
            </div>
            <p className="text-sm font-medium text-foreground">{riderName}</p>
            {showForm && (
                <p className="mt-1 text-sm text-muted-foreground">
                    How was your experience with {riderName}?
                </p>
            )}

            <div className="mt-3 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => {
                    const filled = showForm
                        ? value <= selectedRating
                        : value <= (submittedRating ?? 0);

                    return (
                        <button
                            key={value}
                            type="button"
                            disabled={!showForm || submitting}
                            onClick={() => setSelectedRating(value)}
                            className="rounded p-1 disabled:cursor-default"
                            aria-label={`Rate ${value} stars`}
                        >
                            <Star
                                className={`h-7 w-7 ${
                                    filled ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40'
                                }`}
                            />
                        </button>
                    );
                })}
            </div>

            {showForm ? (
                <div className="mt-3 space-y-3">
                    <Textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Share optional feedback"
                        maxLength={500}
                        rows={3}
                    />
                    {error && <p className="text-sm text-destructive">{error}</p>}
                    <Button
                        onClick={() => void submitRating()}
                        disabled={submitting || selectedRating < 1}
                    >
                        {submitting ? 'Submitting...' : 'Submit rating'}
                    </Button>
                </div>
            ) : submittedRating ? (
                <div className="mt-3 space-y-2">
                    <p className="text-sm font-medium text-foreground">
                        You rated this delivery {submittedRating}/5
                    </p>
                    {data.comment && (
                        <p className="text-sm text-muted-foreground">{data.comment}</p>
                    )}
                </div>
            ) : null}
        </div>
    );
}
