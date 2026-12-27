import type { ReactNode } from 'react';

import { getMessages } from 'next-intl/server';

import { AddedTexts } from '~/components/i18n/AddedTexts';
import {
    PAGE_TEXTS,
    type PageWithTexts,
    pickTexts,
} from '~/lib/i18n/textGroups';

export async function PageTexts({
    children,
    page,
}: Readonly<{ children: ReactNode; page: PageWithTexts }>) {
    return (
        <AddedTexts
            messages={pickTexts(await getMessages(), PAGE_TEXTS[page])}
        >
            {children}
        </AddedTexts>
    );
}
