'use client';

import { DropdownMenuShortcut } from '~/components/ui/dropdown-menu';
import { useIsApplePlatform } from '~/hooks/useIsApplePlatform';
import { keyLabel } from '~/lib/i18n/keyPress';

export function MenuKeys({ keys }: Readonly<{ keys: readonly string[] }>) {
    const isApple = useIsApplePlatform();
    return (
        <DropdownMenuShortcut className="ps-4 tracking-normal">
            <bdi dir="ltr">
                {keys.map((key) => keyLabel(key, isApple)).join(' ')}
            </bdi>
        </DropdownMenuShortcut>
    );
}
