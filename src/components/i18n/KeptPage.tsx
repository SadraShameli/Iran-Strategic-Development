'use client';

import { useLayoutEffect } from 'react';

import { restorePage } from '~/lib/i18n/keptPage';

export function KeptPage() {
    useLayoutEffect(restorePage, []);
    return null;
}
