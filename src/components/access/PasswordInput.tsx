import type { ComponentProps } from 'react';

import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import { IconTooltip } from '~/components/ui/tooltip';

export function PasswordInput({
    isShown,
    onShownChange,
    ...input
}: Omit<ComponentProps<typeof InputGroupInput>, 'className' | 'type'> & {
    readonly isShown: boolean;
    readonly onShownChange: (isShown: boolean) => void;
}) {
    const t = useTranslations('access');
    const label = t(isShown ? 'hidePassword' : 'showPassword');
    return (
        <InputGroup className="h-11 rounded-md" dir="ltr">
            <InputGroupInput
                {...input}
                className="h-full scroll-mt-12 rounded-md px-3"
                type={isShown ? 'text' : 'password'}
            />
            <InputGroupAddon align="inline-end">
                <IconTooltip label={label}>
                    <InputGroupButton
                        aria-label={label}
                        onClick={() => {
                            onShownChange(!isShown);
                        }}
                        size="icon-sm"
                    >
                        {isShown ? <EyeOffIcon /> : <EyeIcon />}
                    </InputGroupButton>
                </IconTooltip>
            </InputGroupAddon>
        </InputGroup>
    );
}
