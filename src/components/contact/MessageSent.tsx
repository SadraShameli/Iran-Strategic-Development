import { CheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { BreakableAddress } from '~/components/contact/BreakableAddress';
import { Button } from '~/components/ui/button';

export function MessageSent({
    email,
    onAgain,
}: Readonly<{ email: string; onAgain: () => void }>) {
    const t = useTranslations('contact.sent');
    const card = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        heading.current?.focus({ preventScroll: true });
        card.current?.scrollIntoView({ block: 'nearest' });
    }, []);

    return (
        <div
            className="mt-6 grid scroll-mt-28 justify-items-start gap-3 rounded-2xl border bg-card p-6 sm:p-8"
            ref={card}
        >
            <CheckIcon aria-hidden className="size-6 text-success" />
            <h2
                className="text-xl font-semibold outline-none"
                ref={heading}
                tabIndex={-1}
            >
                {t('heading')}
            </h2>
            <div className="max-w-full min-w-0 leading-relaxed text-muted-foreground">
                <p>{t('text')}</p>
                <p
                    className="font-medium text-balance wrap-break-word text-foreground rtl:text-end"
                    dir="ltr"
                >
                    <BreakableAddress address={email} />
                </p>
            </div>
            <Button
                className="mt-3"
                onClick={onAgain}
                size="pill"
                variant="outline"
            >
                {t('again')}
            </Button>
        </div>
    );
}
