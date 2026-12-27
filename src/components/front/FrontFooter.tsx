'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';

import { LanguageMenu } from '~/components/access/LanguageChoice';
import { Membership } from '~/components/access/MembershipCheck';
import { ThemeMenu } from '~/components/access/ThemeChoice';
import { useMembership } from '~/components/access/useMembership';
import { InstagramIcon } from '~/components/brand/InstagramIcon';
import { LogoOnSight } from '~/components/brand/LogoOnSight';
import { SECTION_LINKS, SectionLink } from '~/components/front/SectionLink';
import { type PlanPresence, WhenPlanned } from '~/components/front/WhenPlanned';
import { Button } from '~/components/ui/button';
import { HOME_PATH, LOGIN_PATH } from '~/lib/access/privateRoutes';
import { Link, usePathname } from '~/lib/i18n/navigation';
import { CONTACT_PATH, INSTAGRAM_URL, PRIVACY_PATH } from '~/lib/site/contact';

const TEXT_LINK =
    '-mx-2 px-2 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground pointer-coarse:min-w-11';
const CHOICE =
    '-mx-2 px-2 font-normal text-muted-foreground hover:text-foreground pointer-coarse:min-h-11';
const ICON_LINK =
    'size-8 rounded-full text-muted-foreground hover:text-foreground';

export function FrontFooter({
    className,
    hasPlan = true,
    hasStory = false,
}: Readonly<{
    className?: string | undefined;
    hasPlan?: PlanPresence | undefined;
    hasStory?: boolean;
}>) {
    const t = useTranslations('front.closing');
    const sections = useTranslations('front.nav');
    const account = useTranslations('access.menu');
    const site = useTranslations('common.site');
    const pathname = usePathname();
    const membership = useMembership(true);
    const isMember = membership === Membership.Member;
    const currentOn = (path: string) =>
        pathname === path ? 'page' : undefined;
    return (
        <footer
            className={cn(
                'front-gutter relative border-t bg-background py-6 text-sm text-muted-foreground',
                className,
            )}
        >
            <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
                <div className="me-auto flex items-center gap-4">
                    <Link
                        aria-label={site('name')}
                        className="-ms-1 shrink-0 rounded-lg text-foreground"
                        href="/"
                    >
                        <LogoOnSight className="size-20 [--guide:8]" />
                    </Link>
                    <div className="grid gap-1">
                        <p className="font-medium text-balance text-foreground">
                            {t('tagline')}
                        </p>
                        <p>{t('founder')}</p>
                    </div>
                </div>
                <div className="-me-2 flex items-center gap-1">
                    <Button
                        asChild
                        className={`${TEXT_LINK} me-1`}
                        size="sm"
                        variant="link"
                    >
                        <Link
                            aria-current={currentOn(CONTACT_PATH)}
                            href={CONTACT_PATH}
                        >
                            {t('contact')}
                        </Link>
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
            <ul
                aria-label={sections('label')}
                className="mt-4 flex flex-wrap items-center gap-x-7 gap-y-1"
            >
                {SECTION_LINKS.map(({ id, label }) => (
                    <WhenPlanned
                        hasPlan={label === 'plan' ? hasPlan : true}
                        key={id}
                    >
                        <li>
                            <Button
                                asChild
                                className={TEXT_LINK}
                                size="sm"
                                variant="link"
                            >
                                <SectionLink hasStory={hasStory} id={id}>
                                    {sections(label)}
                                </SectionLink>
                            </Button>
                        </li>
                    </WhenPlanned>
                ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-x-7 gap-y-1 border-t pt-4">
                <span className="me-auto">{t('volume')}</span>
                <div className="flex flex-wrap items-center gap-x-7 gap-y-1">
                    <span>{t('rights')}</span>
                    <Button
                        asChild
                        className={TEXT_LINK}
                        size="sm"
                        variant="link"
                    >
                        <Link
                            aria-current={currentOn(PRIVACY_PATH)}
                            href={PRIVACY_PATH}
                        >
                            {t('privacy')}
                        </Link>
                    </Button>
                    <LanguageMenu className={CHOICE} />
                    <ThemeMenu className={CHOICE} />
                    <Button
                        asChild
                        className={cn(
                            TEXT_LINK,
                            membership === Membership.Unknown && 'invisible',
                        )}
                        size="sm"
                        variant="link"
                    >
                        {isMember ? (
                            <Link href={HOME_PATH}>{account('workspace')}</Link>
                        ) : (
                            <Link
                                aria-current={currentOn(LOGIN_PATH)}
                                href={LOGIN_PATH}
                            >
                                {t('members')}
                            </Link>
                        )}
                    </Button>
                </div>
            </div>
        </footer>
    );
}
