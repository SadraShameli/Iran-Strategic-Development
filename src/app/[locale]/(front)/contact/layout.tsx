import type { ReactNode } from 'react';

import { PageTexts } from '~/components/i18n/PageTexts';

export default function ContactTexts({
    children,
}: Readonly<{ children: ReactNode }>) {
    return <PageTexts page="contact">{children}</PageTexts>;
}
