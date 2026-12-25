'use client';

import { TableOfContentsIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
    ResearchToc,
    type ResearchTocProps,
} from '~/components/research/ResearchToc';
import { Button } from '~/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '~/components/ui/sheet';
import { useFormat } from '~/lib/i18n/useFormat';

export function ContentsSheet({ onSelect, ...props }: ResearchTocProps) {
    const t = useTranslations('research.toc');
    const format = useFormat();
    const [isOpen, setIsOpen] = useState(false);
    return (
        <Sheet onOpenChange={setIsOpen} open={isOpen}>
            <SheetTrigger asChild>
                <Button
                    aria-label={t('label')}
                    className="pointer-coarse:min-w-11"
                    size="sm"
                    variant="outline"
                >
                    <TableOfContentsIcon />
                    <span className="@max-[20rem]/bar:sr-only">
                        {t('label')}
                    </span>
                </Button>
            </SheetTrigger>
            <SheetContent
                aria-describedby={undefined}
                className="w-[min(24rem,88vw)] gap-0"
            >
                <SheetHeader className="border-b">
                    <SheetTitle>
                        {t('title', {
                            count: format.count(props.headings.length),
                        })}
                    </SheetTitle>
                </SheetHeader>
                <ResearchToc
                    {...props}
                    onSelect={(heading) => {
                        setIsOpen(false);
                        onSelect(heading);
                    }}
                />
            </SheetContent>
        </Sheet>
    );
}
