'use client';

import { CopyIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import { CONTACT_EMAIL } from '~/lib/site/contact';

export function CopyEmailButton() {
    const t = useTranslations('contact.direct');
    const copy = async (): Promise<void> => {
        const description = <span dir="ltr">{CONTACT_EMAIL}</span>;
        try {
            await navigator.clipboard.writeText(CONTACT_EMAIL);
            toast.success(t('copied'), { description });
        } catch {
            toast.error(t('copyFailed'), { description });
        }
    };
    return (
        <Button
            aria-label={t('copy')}
            className="size-9 rounded-full"
            onClick={() => {
                void copy();
            }}
            size="icon"
            variant="ghost"
        >
            <CopyIcon />
        </Button>
    );
}
