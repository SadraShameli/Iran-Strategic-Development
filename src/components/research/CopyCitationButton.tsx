'use client';

import { CheckIcon, CopyIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toast';
import { IconTooltip } from '~/components/ui/tooltip';
import { useCopied } from '~/hooks/useCopied';
import { researchHref } from '~/lib/book/research/researchLocation';
import { withoutDirectionMarks } from '~/lib/i18n/bidi';
import { localizedPath } from '~/lib/i18n/localePath';

export interface CitedPlace {
    readonly line: null | number;
    readonly section: null | string;
}

export function CopyCitationButton({
    id,
    placeNow,
    title,
}: Readonly<{ id: string; placeNow: () => CitedPlace; title: string }>) {
    const t = useTranslations('research.citation');
    const locale = useLocale();
    const { copy, isCopied } = useCopied();

    const cite = (): void => {
        const { line, section } = placeNow();
        const link = new URL(
            localizedPath(researchHref({ doc: id, line }), locale),
            globalThis.location.origin,
        ).href;
        const citation = withoutDirectionMarks(
            section === null
                ? t('document', { link, title })
                : t('section', { link, section, title }),
        );
        void copy(citation, () => {
            toast.error(t('failed'), {
                description: (
                    <span className="wrap-anywhere select-all" dir="auto">
                        {citation}
                    </span>
                ),
            });
        });
    };
    const label = t(isCopied ? 'copied' : 'copy');
    return (
        <IconTooltip label={label}>
            <Button
                aria-label={label}
                className="pointer-coarse:min-w-11"
                onClick={() => {
                    cite();
                }}
                size="sm"
                variant="outline"
            >
                {isCopied ? <CheckIcon /> : <CopyIcon />}
                <span aria-live="polite" className="@max-lg/bar:sr-only">
                    {label}
                </span>
            </Button>
        </IconTooltip>
    );
}
