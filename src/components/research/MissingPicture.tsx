import type { ReactNode } from 'react';

import { ImageOffIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { directionOf } from '~/lib/i18n/Locale';

export function MissingPicture({
    children,
}: Readonly<{ children: ReactNode }>) {
    const t = useTranslations('research.content');
    const locale = useLocale();
    return (
        <span
            className="inline-flex max-w-full items-start gap-2 rounded-md border px-2.5 py-1.5 align-middle text-sm/6 text-muted-foreground"
            data-slot="missing-picture"
            dir={directionOf(locale)}
            lang={locale}
        >
            <ImageOffIcon aria-hidden className="mt-1 size-4 shrink-0" />
            <span className="min-w-0 wrap-anywhere">
                {children === null
                    ? t('picture')
                    : t.rich('pictureOf', {
                          description: () => <bdi lang="">{children}</bdi>,
                      })}
            </span>
        </span>
    );
}
