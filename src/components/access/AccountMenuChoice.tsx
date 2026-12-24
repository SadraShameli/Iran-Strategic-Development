import type { LucideIcon } from 'lucide-react';

import {
    DropdownMenuPortal,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
} from '~/components/ui/dropdown-menu';
import { useIsMobile } from '~/hooks/use-mobile';
import { type TextDirection } from '~/lib/i18n/Locale';

const BESIDE_ROW = { alignOffset: -5, sideOffset: 6 };
const BELOW_ROW = { alignOffset: 38, sideOffset: -188 };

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
    const isMobile = useIsMobile();
    const current = options.find((option) => option.value === value);
    return (
        <DropdownMenuSub>
            <DropdownMenuSubTrigger className="min-h-9 gap-2 px-2 [&>svg:last-child]:ms-0 rtl:[&>svg:last-child]:rotate-180">
                <Icon />
                {label}
                <span className="ms-auto text-muted-foreground">
                    {current?.label}
                </span>
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
                <DropdownMenuSubContent
                    {...(isMobile ? BELOW_ROW : BESIDE_ROW)}
                    className="w-48"
                    collisionPadding={16}
                >
                    <DropdownMenuRadioGroup
                        onValueChange={onChoose}
                        value={value}
                    >
                        {options.map((option) => (
                            <DropdownMenuRadioItem
                                className="min-h-9 gap-2 ps-2"
                                key={option.value}
                                onSelect={(event) => {
                                    if (isKeptOpen) event.preventDefault();
                                }}
                                value={option.value}
                            >
                                {option.icon ? <option.icon /> : null}
                                <span
                                    dir={option.direction}
                                    lang={option.language}
                                >
                                    {option.label}
                                </span>
                            </DropdownMenuRadioItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
            </DropdownMenuPortal>
        </DropdownMenuSub>
    );
}
