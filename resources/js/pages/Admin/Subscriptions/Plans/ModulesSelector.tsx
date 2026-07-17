import { Button } from '@/components/ui/button';
import { ALL_MODULE_KEYS, MODULE_GROUPS, REQUIRED_MODULE_KEYS } from './module-list';

interface Props {
    value: string[];
    onChange: (keys: string[]) => void;
}

export function ModulesSelector({ value, onChange }: Props) {
    // Ensure required keys are always included
    const effectiveValue = [...new Set([...REQUIRED_MODULE_KEYS, ...value])];

    const toggle = (key: string, required: boolean) => {
        if (required) return; // never toggle required modules
        if (effectiveValue.includes(key)) {
            onChange(effectiveValue.filter((k) => k !== key && !REQUIRED_MODULE_KEYS.includes(k)));
        } else {
            onChange([...effectiveValue.filter((k) => !REQUIRED_MODULE_KEYS.includes(k)), key]);
        }
    };

    const toggleGroup = (keys: string[], groupRequired: boolean) => {
        if (groupRequired) return;
        const optionalKeys = keys.filter((k) => !REQUIRED_MODULE_KEYS.includes(k));
        const allSelected = optionalKeys.every((k) => effectiveValue.includes(k));
        const currentOptional = effectiveValue.filter((k) => !REQUIRED_MODULE_KEYS.includes(k));
        if (allSelected) {
            onChange(currentOptional.filter((k) => !optionalKeys.includes(k)));
        } else {
            onChange([...new Set([...currentOptional, ...optionalKeys])]);
        }
    };

    const optionalKeys = ALL_MODULE_KEYS.filter((k) => !REQUIRED_MODULE_KEYS.includes(k));
    const selectedOptionalCount = optionalKeys.filter((k) => effectiveValue.includes(k)).length;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm"
                    onClick={() => onChange([...optionalKeys])}>
                    Select All Optional
                </Button>
                <Button type="button" variant="outline" size="sm"
                    onClick={() => onChange([])}>
                    Clear Optional
                </Button>
                <span className="text-sm text-muted-foreground ml-1">
                    {REQUIRED_MODULE_KEYS.length} required always on &bull;{' '}
                    {selectedOptionalCount} / {optionalKeys.length} optional selected
                </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {MODULE_GROUPS.map((group) => {
                    const groupKeys = group.items.map((i) => i.key);
                    const groupRequired = !!group.required;
                    const allGroupSelected = groupKeys.every((k) => effectiveValue.includes(k));
                    const someGroupSelected = groupKeys.some((k) => effectiveValue.includes(k));

                    return (
                        <div key={group.group}
                            className={`rounded-lg border p-3 space-y-2 ${groupRequired ? 'bg-muted/40' : ''}`}>
                            <button
                                type="button"
                                onClick={() => toggleGroup(groupKeys, groupRequired)}
                                className="flex items-center gap-1.5 w-full text-left"
                                disabled={groupRequired}
                            >
                                <input
                                    type="checkbox"
                                    readOnly
                                    checked={allGroupSelected}
                                    disabled={groupRequired}
                                    ref={(el) => {
                                        if (el) el.indeterminate = !allGroupSelected && someGroupSelected;
                                    }}
                                    className="rounded border-gray-300 text-green-600 pointer-events-none disabled:opacity-60"
                                />
                                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    {group.group}
                                    {groupRequired && (
                                        <span className="ml-1.5 text-[10px] bg-amber-100 text-amber-700 rounded px-1 py-0.5 font-bold">
                                            always on
                                        </span>
                                    )}
                                </span>
                            </button>
                            <div className="space-y-1.5 pl-1">
                                {group.items.map((item) => (
                                    <div key={item.key} className="space-y-0.5">
                                        <label
                                            className={`flex items-center gap-2 text-sm ${item.required ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={effectiveValue.includes(item.key)}
                                                disabled={!!item.required}
                                                onChange={() => toggle(item.key, !!item.required)}
                                                className="rounded border-gray-300 text-green-600 shadow-sm focus:ring-green-200 disabled:opacity-60"
                                            />
                                            {item.label}
                                            {item.required && (
                                                <span className="text-[10px] text-amber-600 font-medium">required</span>
                                            )}
                                        </label>
                                        {item.description && (
                                            <p className="pl-6 text-xs text-muted-foreground leading-snug">
                                                {item.description}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

