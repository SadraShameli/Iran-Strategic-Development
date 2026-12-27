import type { ReactNode } from 'react';

import { PageTexts } from '~/components/i18n/PageTexts';

export default function BookTexts({
    children,
}: Readonly<{ children: ReactNode }>) {
    return <PageTexts page="book">{children}</PageTexts>;
}
