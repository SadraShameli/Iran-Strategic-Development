import { MailIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { InstagramIcon } from '~/components/brand/InstagramIcon';
import { LogoOnSight } from '~/components/brand/LogoOnSight';
import { Button } from '~/components/ui/button';
import { LOGIN_PATH } from '~/lib/access/privateRoutes';
import { Link } from '~/lib/i18n/navigation';
import { CONTACT_EMAIL, CONTACT_PATH, INSTAGRAM_URL } from '~/lib/site/contact';

const TEXT_LINK = 'px-0 text-sm text-muted-foreground hover:text-foreground';
const ICON_LINK =
    'size-8 rounded-full text-muted-foreground hover:text-foreground';

export function FrontFooter() {
    const t = useTranslations('front.closing');
    const account = useTranslations('access.menu');
    const site = useTranslations('common.site');
    return (
        <footer className="front-gutter relative border-t bg-background py-6 text-sm text-muted-foreground">
            <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
                <div className="me-auto flex items-center gap-4">
                    <Link
                        aria-label={site('name')}
                        className="-ms-3 shrink-0 rounded-lg text-foreground"
                        href="/"
                    >
                        <LogoOnSight className="size-20 [--guide:8]" />
                    </Link>
                    <div className="grid gap-1">
                        <p className="font-medium text-foreground">
                            {t('tagline')}
                        </p>
                        <p>{t('founder')}</p>
                    </div>
                </div>
                <div className="-me-2 flex items-center gap-1">
                    <Button
                        asChild
                        className={`me-3 ${TEXT_LINK}`}
                        size="sm"
                        variant="link"
                    >
                        <Link href={CONTACT_PATH}>{t('contact')}</Link>
                    </Button>
                    <Button
                        asChild
                        className={ICON_LINK}
                        size="icon"
                        variant="ghost"
                    >
                        <a
                            aria-label={account('email')}
                            href={`mailto:${CONTACT_EMAIL}`}
                        >
                            <MailIcon />
                        </a>
                    </Button>
                    <Button
                        asChild
                        className={ICON_LINK}
                        size="icon"
                        variant="ghost"
                    >
                        <a
                            aria-label={account('instagram')}
                            href={INSTAGRAM_URL}
                            rel="noopener noreferrer"
                            target="_blank"
                        >
                            <InstagramIcon />
                        </a>
                    </Button>
                </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-1 border-t pt-4">
                <span className="me-auto">{t('volume')}</span>
                <span>{t('rights')}</span>
                <Button asChild className={TEXT_LINK} size="sm" variant="link">
                    <Link href={LOGIN_PATH}>{t('members')}</Link>
                </Button>
            </div>
        </footer>
    );
}
