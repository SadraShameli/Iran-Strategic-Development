'use client';

import { CopyIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import { researchCitation } from '~/lib/book/research/researchBrowse';

export function CopyCitationButton({
    id,
    line,
    section,
}: Readonly<{ id: string; line: null | number; section: null | string }>) {
    const t = useTranslations('research.citation');
    const copy = async (): Promise<void> => {
        const citation = researchCitation(id, line, section);
        const description = <span dir="ltr">{citation}</span>;
        try {
            await navigator.clipboard.writeText(citation);
            toast.success(t('copied'), { description });
        } catch {
            toast.error(t('failed'), { description });
        }
    };
    return (
        <Button
            onClick={() => {
                void copy();
            }}
            size="sm"
            variant="outline"
        >
            <CopyIcon />
            {t('copy')}
        </Button>
    );
}
