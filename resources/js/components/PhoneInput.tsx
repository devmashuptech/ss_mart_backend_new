import React from 'react';
import { PhoneInput as ReactPhoneInput, CountryIso2 } from 'react-international-phone';
import 'react-international-phone/style.css';

interface PhoneInputProps {
    value: string;
    onChange: (phone: string, country: { iso2: string; dialCode: string; name: string }) => void;
    defaultCountry?: CountryIso2;
    className?: string;
    error?: string;
    disabled?: boolean;
}

export default function PhoneInput({
    value,
    onChange,
    defaultCountry = 'us',
    className = '',
    error,
    disabled = false,
}: PhoneInputProps) {
    return (
        <div className={className}>
            <ReactPhoneInput
                defaultCountry={defaultCountry}
                value={value}
                onChange={(phone, meta) => {
                    onChange(phone, {
                        iso2: meta.country.iso2,
                        dialCode: meta.country.dialCode,
                        name: meta.country.name,
                    });
                }}
                disabled={disabled}
                inputClassName={`w-full px-3 py-2 border ${error ? 'border-red-500' : 'border-border'
                    } rounded-lg focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent text-foreground`}
                countrySelectorStyleProps={{
                    buttonClassName: `border ${error ? 'border-red-500' : 'border-border'
                        } rounded-l-lg hover:bg-muted/40 min-w-[80px]`,
                }}
            />
            {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
        </div>
    );
}
