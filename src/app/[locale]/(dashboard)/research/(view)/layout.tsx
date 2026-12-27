import type { ReactNode } from 'react';

import { PageTexts } from '~/components/i18n/PageTexts';

export default function ResearchTexts({
    children,
}: Readonly<{ children: ReactNode }>) {
    return <PageTexts page="research">{children}</PageTexts>;
}
