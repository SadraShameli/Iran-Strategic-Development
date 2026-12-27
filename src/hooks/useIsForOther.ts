'use client';

import { useSnapshot } from '~/hooks/useSnapshot';

export function useIsForOther(memberId: null | string): boolean {
    const { member } = useSnapshot();
    return memberId !== null && member !== null && member !== memberId;
}
