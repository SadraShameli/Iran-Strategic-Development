import type { ReactNode } from 'react';

import { PageTexts } from '~/components/i18n/PageTexts';

export default function OverviewTexts({
    children,
}: Readonly<{ children: ReactNode }>) {
    return <PageTexts page="dashboard">{children}</PageTexts>;
}
