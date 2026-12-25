'use client';

import { CheckIcon, CopyIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toast';
import { IconTooltip } from '~/components/ui/tooltip';
import { useCopied } from '~/hooks/useCopied';
import { CONTACT_EMAIL } from '~/lib/site/contact';

export function CopyEmailButton({
    className,
}: Readonly<{ className: string }>) {
    const t = useTranslations('contact.direct');
    const { copy, isCopied } = useCopied();
    return (
        <div className="flex items-center gap-1">
            <span className="text-sm text-success max-sm:sr-only" role="status">
                {isCopied ? t('copied') : null}
            </span>
            <IconTooltip label={t(isCopied ? 'copied' : 'copy')}>
                <Button
                    aria-label={t('copy')}
                    className={className}
                    onClick={() => {
                        void copy(CONTACT_EMAIL, () => {
                            toast.error(t('copyFailed'), {
                                description: (
                                    <span dir="ltr">{CONTACT_EMAIL}</span>
                                ),
                            });
                        });
                    }}
                    size="icon"
                    variant="ghost"
                >
                    {isCopied ? (
                        <CheckIcon className="text-success" />
                    ) : (
                        <CopyIcon />
                    )}
                </Button>
            </IconTooltip>
        </div>
    );
}
