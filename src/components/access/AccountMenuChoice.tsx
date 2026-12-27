import type { LucideIcon } from 'lucide-react';

import { ChevronDownIcon } from 'lucide-react';
import { useId, useState } from 'react';

import type { TextDirection } from '~/lib/i18n/Locale';

import { MENU_ROW } from '~/components/access/menuLook';
import {
    DropdownMenuItem,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
} from '~/components/ui/dropdown-menu';

export interface AccountMenuOption {
    readonly direction?: TextDirection;
    readonly icon?: LucideIcon;
    readonly label: string;
    readonly language?: string;
    readonly value: string;
}

export function AccountMenuChoice({
    icon: Icon,
    isKeptOpen = false,
    label,
    onChoose,
    options,
    value,
}: Readonly<{
    icon: LucideIcon;
    isKeptOpen?: boolean;
    label: string;
    onChoose: (value: string) => void;
    options: readonly AccountMenuOption[];
    value: string;
}>) {
    const optionsId = useId();
    const [isOpen, setIsOpen] = useState(false);
    const current = options.find((option) => option.value === value);
    return (
        <>
            <DropdownMenuItem
                aria-controls={isOpen ? optionsId : undefined}
                aria-expanded={isOpen}
                className={`group ${MENU_ROW}`}
                onSelect={(event) => {
                    event.preventDefault();
                    setIsOpen(!isOpen);
                }}
            >
                <Icon />
                {label}
                <span className="ms-auto text-muted-foreground">
                    {current?.label}
                </span>
                <ChevronDownIcon className="transition-transform group-aria-expanded:rotate-180" />
            </DropdownMenuItem>
            {isOpen ? (
                <DropdownMenuRadioGroup
                    aria-label={label}
                    id={optionsId}
                    onValueChange={onChoose}
                    value={value}
                >
                    {options.map((option) => (
                        <DropdownMenuRadioItem
                            className={`${MENU_ROW} ps-8`}
                            key={option.value}
                            onClick={(event) => {
                                if (event.detail > 1) event.preventDefault();
                            }}
                            onSelect={(event) => {
                                if (isKeptOpen) event.preventDefault();
                            }}
                            value={option.value}
                        >
                            {option.icon ? (
                                <option.icon className="text-muted-foreground" />
                            ) : null}
                            <span dir={option.direction} lang={option.language}>
                                {option.label}
                            </span>
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            ) : null}
        </>
    );
}
