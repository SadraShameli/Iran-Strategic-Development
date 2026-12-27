import type { ReactNode } from 'react';

import { PageTexts } from '~/components/i18n/PageTexts';

export default function EditTexts({
    children,
}: Readonly<{ children: ReactNode }>) {
    return <PageTexts page="edit">{children}</PageTexts>;
}
