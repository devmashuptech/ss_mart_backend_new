import { LucideIcon } from 'lucide-react';

interface StatsCardProps {
    title: string;
    value: string | number;
    icon: LucideIcon;
    iconColor?: string;
    description?: string;
}

export default function StatsCard({ title, value, icon: Icon, iconColor = 'text-muted-foreground', description }: StatsCardProps) {
    return (
        <div className="bg-card rounded-lg border p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
                <div className="flex-1">
                    <p className="text-sm font-medium text-muted-foreground mb-3">{title}</p>
                    <p className="text-3xl font-bold">{value}</p>
                    {description && (
                        <p className="text-xs text-muted-foreground mt-2">{description}</p>
                    )}
                </div>
                <div className={`${iconColor}`}>
                    <Icon className="w-5 h-5" />
                </div>
            </div>
        </div>
    );
}
