import React, { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Heart } from 'lucide-react';

export interface DeliveryTipSettings {
    enabled: boolean;
    presets: number[];
    min: number;
    max: number;
}

interface DeliveryTipSelectorProps {
    settings: DeliveryTipSettings;
    value: number;
    onChange: (amount: number) => void;
    disabled?: boolean;
}

export default function DeliveryTipSelector({
    settings,
    value,
    onChange,
    disabled = false,
}: DeliveryTipSelectorProps) {
    const [customInput, setCustomInput] = useState('');
    const [showCustom, setShowCustom] = useState(false);

    useEffect(() => {
        const isPreset = settings.presets.includes(value);
        if (value > 0 && !isPreset) {
            setShowCustom(true);
            setCustomInput(String(value));
        } else if (value === 0) {
            setShowCustom(false);
            setCustomInput('');
        }
    }, [value, settings.presets]);

    const applyCustomTip = () => {
        const parsed = parseFloat(customInput);
        if (Number.isNaN(parsed) || parsed <= 0) {
            onChange(0);
            return;
        }

        const clamped = Math.min(settings.max, Math.max(settings.min, parsed));
        onChange(Math.round(clamped * 100) / 100);
    };

    return (
        <div className="bg-card rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-2 mb-1">
                <Heart className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-bold text-foreground">Tip your delivery partner</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
                100% of your tip goes to the delivery partner who delivers your order.
            </p>

            <div className="flex flex-wrap gap-2">
                {settings.presets.map((preset) => (
                    <button
                        key={preset}
                        type="button"
                        disabled={disabled}
                        onClick={() => onChange(preset)}
                        className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition ${
                            value === preset && !showCustom
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-border hover:border-primary/50 text-foreground'
                        }`}
                    >
                        ₹{preset}
                    </button>
                ))}
                <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setShowCustom((prev) => !prev)}
                    className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition ${
                        showCustom && value > 0 && !settings.presets.includes(value)
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border hover:border-primary/50 text-foreground'
                    }`}
                >
                    Custom
                </button>
            </div>

            {showCustom && (
                <div className="mt-4 flex gap-2 items-center">
                    <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
                        <Input
                            type="number"
                            min={settings.min}
                            max={settings.max}
                            step="1"
                            value={customInput}
                            disabled={disabled}
                            onChange={(e) => setCustomInput(e.target.value)}
                            onBlur={applyCustomTip}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    applyCustomTip();
                                }
                            }}
                            className="pl-8"
                            placeholder={`${settings.min} – ${settings.max}`}
                        />
                    </div>
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={applyCustomTip}
                        className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
                    >
                        Apply
                    </button>
                </div>
            )}

            <p className="text-xs text-muted-foreground mt-3">
                Tip amount: ₹{Math.min(settings.max, Math.max(0, value)).toFixed(2)} (min ₹{settings.min}, max ₹{settings.max})
            </p>
        </div>
    );

}
