import type { ReactNode } from 'react';

import { ArrowUpRightIcon, MailIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { InstagramIcon } from '~/components/brand/InstagramIcon';
import { CopyEmailButton } from '~/components/contact/CopyEmailButton';
import { EmailLink } from '~/components/contact/EmailLink';
import { Button } from '~/components/ui/button';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '~/lib/site/contact';

const ADDRESS = 'font-medium wrap-anywhere underline-offset-4 hover:underline';
const HANDLE = `@${INSTAGRAM_HANDLE}`;

export function DirectWays() {
    const t = useTranslations('contact.direct');
    return (
        <section aria-labelledby="direct-contact">
            <h2 className="mb-4 text-lg font-semibold" id="direct-contact">
                {t('heading')}
            </h2>
            <ul className="border-t">
                <Way
                    action={<CopyEmailButton />}
                    icon={<MailIcon />}
                    label={t('email')}
                >
                    <EmailLink className={ADDRESS} />
                </Way>
                <Way
                    action={
                        <Button
                            asChild
                            className="size-9 rounded-full"
                            size="icon"
                            variant="ghost"
                        >
                            <a
                                aria-hidden
                                href={INSTAGRAM_URL}
                                rel="noopener noreferrer"
                                tabIndex={-1}
                                target="_blank"
                            >
                                <ArrowUpRightIcon className="rtl:-scale-x-100" />
                            </a>
                        </Button>
                    }
                    icon={<InstagramIcon />}
                    label={t('instagram')}
                >
                    <a
                        aria-label={t('newTab', { handle: HANDLE })}
                        className={ADDRESS}
                        dir="ltr"
                        href={INSTAGRAM_URL}
                        rel="noopener noreferrer"
                        target="_blank"
                    >
                        {HANDLE}
                    </a>
                </Way>
            </ul>
        </section>
    );
}

function Way({
    action,
    children,
    icon,
    label,
}: Readonly<{
    action: ReactNode;
    children: ReactNode;
    icon: ReactNode;
    label: string;
}>) {
    return (
        <li className="flex items-center gap-4 border-b py-4 [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-muted-foreground">
            {icon}
            <div className="me-auto grid min-w-0 justify-items-start gap-0.5">
                <span className="text-sm text-muted-foreground">{label}</span>
                {children}
            </div>
            <div className="-me-2.5 shrink-0">{action}</div>
        </li>
    );
}
