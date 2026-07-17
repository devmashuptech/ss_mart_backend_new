import AppLogoIcon from './app-logo-icon';
import { usePage } from '@inertiajs/react';

export default function AppLogo() {
    const { settings } = usePage().props as { settings: Record<string, string> };

    // Always show logo and title/app name in admin panel
    return (
        <>
            <div className="flex aspect-square size-8 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
                {settings.app_logo ? (
                    <img
                        src={settings.app_logo}
                        alt={settings.app_name || 'Logo'}
                        className="size-7 object-contain"
                    />
                ) : (
                    <AppLogoIcon className="size-5 fill-current text-white dark:text-black" />
                )}
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="mb-0.5 truncate leading-tight font-semibold">
                    {settings.site_title || settings.app_name || 'Laravel Starter Kit'}
                </span>
            </div>
        </>
    );
}
