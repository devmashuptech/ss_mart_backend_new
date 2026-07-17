import { useEffect } from 'react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { requestNotificationPermission, isNotificationSupported } from '@/lib/firebase';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    // Auto-register FCM token for admin users so low-stock / order alerts arrive
    useEffect(() => {
        if (!isNotificationSupported()) return;
        if (Notification.permission === 'granted') {
            // Already granted — silently refresh the token registration
            requestNotificationPermission().catch(() => { });
        } else if (Notification.permission === 'default') {
            // Ask once; browser will remember the answer
            requestNotificationPermission().catch(() => { });
        }
        // 'denied' — respect the user's choice, do nothing
    }, []);

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar" className="overflow-x-hidden">
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                <div className="p-4 md:p-6">
                    {children}
                </div>
            </AppContent>
        </AppShell>
    );
}
