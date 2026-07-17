import React, { useEffect, useState } from 'react';
import { requestNotificationPermission, onMessageListener, showNotification, isNotificationSupported, getCurrentToken } from '@/lib/firebase';
import { Bell, X } from 'lucide-react';
import { usePage } from '@inertiajs/react';
import { toast } from 'sonner';

interface NotificationToast {
    id: number;
    title: string;
    body: string;
}

export default function NotificationProvider({ children }: { children: React.ReactNode }) {
    const { props } = usePage();
    const user = (props as any).auth?.user || (props as any).user;

    const [notificationsEnabled, setNotificationsEnabled] = useState(false);
    const [showButton, setShowButton] = useState(false);
    const [isEnabling, setIsEnabling] = useState(false);
    const [toasts, setToasts] = useState<NotificationToast[]>([]);
    const [listenerSetup, setListenerSetup] = useState(false);

    // Read VAPID key from Inertia shared props at runtime
    const vapidKey = (props as any).settings?.firebase_vapid_key as string | undefined;

    // Setup message listener (only once)
    const setupMessageListener = () => {
        if (listenerSetup) return;

        setListenerSetup(true);
        onMessageListener().then((payload: any) => {
            console.log('Received foreground message:', payload);

            const title = payload.notification?.title || 'New Notification';
            const body = payload.notification?.body || '';

            // Show toast notification
            const id = Date.now();
            setToasts(prev => [...prev, { id, title, body }]);

            // Auto remove after 5 seconds
            setTimeout(() => {
                setToasts(prev => prev.filter(t => t.id !== id));
            }, 5000);

            // Show browser notification if page is not focused
            if (document.hidden) {
                showNotification(title, body);
            }
        }).catch(err => console.error('Error listening for messages:', err));
    };

    useEffect(() => {
        // Allow notifications for both logged-in users and guests
        if (!isNotificationSupported()) {
            return;
        }

        // Check current notification permission
        const currentPermission = Notification.permission;

        if (currentPermission === 'granted') {
            setNotificationsEnabled(true);
            setShowButton(false);

            // Get and log current token
            getCurrentToken().then(token => {
                if (token) {
                    console.log('🔔 FCM Token loaded on page:', token);
                }
            }).catch(err => console.error('Error getting FCM token:', err));

            // Setup message listener
            setupMessageListener();
        } else if (currentPermission === 'default') {
            // Show button to enable notifications for everyone (logged-in or guest)
            setShowButton(true);
        } else {
            // Permission denied - don't show button
            setShowButton(false);
        }
    }, []); // Remove user dependency to work for guests too

    const enableNotifications = async () => {
        if (!isNotificationSupported()) {
            toast.error('Your browser does not support push notifications.');
            return;
        }

        setIsEnabling(true);
        try {
            const token = await requestNotificationPermission(vapidKey || undefined);

            const permission = Notification.permission;

            if (permission === 'granted') {
                setNotificationsEnabled(true);
                setShowButton(false);
                toast.success('Notifications enabled!');
                setupMessageListener();
            } else if (permission === 'denied') {
                toast.error('Notifications are blocked. Please enable them in your browser settings.');
            }
            // 'default' = user dismissed — no feedback, keep bar visible
        } catch (error) {
            console.error('Error enabling notifications:', error);
            toast.error('Could not enable notifications. Please try again.');
        } finally {
            setIsEnabling(false);
        }
    };

    const removeToast = (id: number) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    };

    return (
        <>
            {children}

            {/* Enable Notifications — bottom consent bar */}
            {user && showButton && (
                <div className="fixed bottom-0 inset-x-0 z-50 bg-card border-t shadow-lg px-4 py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <Bell className="h-5 w-5 text-primary shrink-0" />
                        <p className="text-sm text-foreground">
                            <span className="font-medium">Enable notifications</span>
                            <span className="text-muted-foreground ml-1 hidden sm:inline">— get instant updates on your orders and offers.</span>
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={enableNotifications}
                            disabled={isEnabling}
                            className="bg-primary text-primary-foreground text-sm font-medium px-4 py-1.5 rounded-md hover:bg-primary/90 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {isEnabling ? 'Enabling…' : 'Enable'}
                        </button>
                        <button
                            onClick={() => setShowButton(false)}
                            className="text-muted-foreground hover:text-foreground p-1 rounded"
                            aria-label="Dismiss"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            )}

            {/* Notification Toasts — bottom-right */}
            <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
                {toasts.map(toast => (
                    <div
                        key={toast.id}
                        className="bg-card border-l-4 border-primary shadow-lg rounded-lg p-4 animate-slide-in"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-foreground text-sm">{toast.title}</h4>
                                <p className="text-sm text-muted-foreground mt-1 break-words">{toast.body}</p>
                            </div>
                            <button
                                onClick={() => removeToast(toast.id)}
                                className="ml-2 text-muted-foreground hover:text-foreground flex-shrink-0"
                                aria-label="Close notification"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}
