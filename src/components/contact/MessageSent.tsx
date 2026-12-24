import { CheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { Button } from '~/components/ui/button';
import { leftToRight } from '~/lib/i18n/bidi';

export function MessageSent({
    email,
    onAgain,
}: Readonly<{ email: string; onAgain: () => void }>) {
    const t = useTranslations('contact.sent');
    const heading = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        heading.current?.focus();
    }, []);

    return (
        <div className="grid justify-items-start gap-3 rounded-2xl border bg-card p-6 sm:p-8">
            <CheckIcon aria-hidden className="size-6 text-success" />
            <h2
                className="text-xl font-semibold outline-none"
                ref={heading}
                tabIndex={-1}
            >
                {t('heading')}
            </h2>
            <p className="leading-relaxed wrap-anywhere text-muted-foreground">
                {t('text', { email: leftToRight(email) })}
            </p>
            <Button
                className="mt-3 h-9 rounded-full px-4"
                onClick={onAgain}
                variant="outline"
            >
                {t('again')}
            </Button>
        </div>
    );
}
