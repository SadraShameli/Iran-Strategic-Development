import { type CSSProperties, type RefCallback, useState } from 'react';

import { useHeight } from '~/hooks/useTableLayout';

export function useBarsAbove(): readonly [
    RefCallback<HTMLElement>,
    CSSProperties & Record<'--bars-above', string>,
] {
    const [bar, setBar] = useState<HTMLElement | null>(null);
    return [setBar, { '--bars-above': `${String(useHeight(bar))}px` }];
}
