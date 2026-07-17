export type * from './auth';
export type * from './navigation';
export type * from './ui';

import type { Auth } from './auth';

export type SuperAdminStore = {
    id: number;
    name: string;
    is_active: number;
};

export type SharedData = {
    name: string;
    auth: Auth;
    sidebarOpen: boolean;
    superAdminStores: SuperAdminStore[] | null;
    superAdminActiveStoreId: number | null;
    subscriptionModules: string[] | null;
    deliveryPartnerEnabled: boolean;
    [key: string]: unknown;
};
