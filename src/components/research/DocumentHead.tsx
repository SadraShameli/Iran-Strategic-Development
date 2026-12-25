'use client';

import { useTranslations } from 'next-intl';

import { Persian } from '~/components/book/Persian';
import { Badge } from '~/components/ui/badge';
import { useFormat } from '~/lib/i18n/useFormat';

export function DocumentHead({
    kindLabel,
    title,
    words,
}: Readonly<{
    kindLabel: null | string;
    title: string;
    words: null | number;
}>) {
    const t = useTranslations('research.reader');
    const format = useFormat();
    return (
        <header className="px-4 pt-6 @2xl:px-6" dir="rtl">
            <div className="mx-auto flex max-w-text flex-col gap-3 border-b pb-5">
                <Persian
                    as="h2"
                    className="text-2xl/normal font-bold wrap-anywhere @2xl:text-3xl/normal"
                >
                    {title}
                </Persian>
                <div className="flex flex-wrap items-center gap-3 empty:hidden">
                    {kindLabel ? (
                        <Badge className="font-normal" variant="outline">
                            <bdi>{kindLabel}</bdi>
                        </Badge>
                    ) : null}
                    {words === null ? null : (
                        <bdi className="text-xs text-muted-foreground tabular-nums">
                            {t('words', {
                                count: words,
                                words: format.count(words),
                            })}
                        </bdi>
                    )}
                </div>
            </div>
        </header>
    );
}
