import type { ReactNode } from 'react';

import { ExternalLinkIcon, MailIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { InstagramIcon } from '~/components/brand/InstagramIcon';
import { BreakableAddress } from '~/components/contact/BreakableAddress';
import { CopyEmailButton } from '~/components/contact/CopyEmailButton';
import { EmailLink } from '~/components/contact/EmailLink';
import { Button } from '~/components/ui/button';
import { IconTooltip } from '~/components/ui/tooltip';
import { leftToRight } from '~/lib/i18n/bidi';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '~/lib/site/contact';

const ADDRESS =
    'font-medium text-balance wrap-break-word underline-offset-4 hover:underline pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:items-center';
const ACTION =
    'size-9 rounded-full text-muted-foreground hover:text-foreground';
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
                    action={<CopyEmailButton className={ACTION} />}
                    icon={<MailIcon />}
                    label={t('email')}
                >
                    <EmailLink className={ADDRESS} />
                </Way>
                <Way
                    action={
                        <IconTooltip
                            label={t('newTab', { handle: leftToRight(HANDLE) })}
                        >
                            <Button
                                asChild
                                className={ACTION}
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
                                    <ExternalLinkIcon className="rtl:-scale-x-100" />
                                </a>
                            </Button>
                        </IconTooltip>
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
                        <span>
                            <BreakableAddress address={HANDLE} />
                        </span>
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
