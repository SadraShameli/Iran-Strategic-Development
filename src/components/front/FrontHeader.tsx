'use client';

import { MailIcon, MenuIcon, UserRoundIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps } from 'react';

import { AccountMenu } from '~/components/access/AccountMenu';
import { Wordmark } from '~/components/brand/Wordmark';
import { LightTrail } from '~/components/front/LightTrail';
import { FrontSection } from '~/components/front/sections';
import { useStoryValue } from '~/components/front/StoryProvider';
import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Link } from '~/lib/i18n/navigation';
import { CONTACT_PATH } from '~/lib/site/contact';

const PLAIN =
    'bg-transparent! text-muted-foreground hover:text-foreground aria-expanded:text-foreground';
const NAV_LINK = `${PLAIN} relative h-8 px-3 text-sm aria-current:text-foreground lg:max-xl:ltr:px-1.5`;

const LINKS: readonly {
    readonly id: string;
    readonly label: FrontSectionName;
}[] = [
    { id: FrontSection.Problem, label: 'problem' },
    { id: FrontSection.School, label: 'school' },
    { id: FrontSection.Lands, label: 'lands' },
    { id: FrontSection.Plan, label: 'plan' },
    { id: FrontSection.Horizons, label: 'horizons' },
];

type FrontSectionName = 'horizons' | 'lands' | 'plan' | 'problem' | 'school';

export function FrontHeader({
    contentId,
    hasPlan = true,
    isContactPage = false,
}: Readonly<{
    contentId: string;
    hasPlan?: boolean;
    isContactPage?: boolean;
}>) {
    const t = useTranslations('front.nav');
    const account = useTranslations('access.menu');
    const section = useStoryValue((snapshot) => snapshot.section);
    const links = LINKS.filter(({ label }) => hasPlan || label !== 'plan');
    return (
        <header className="fixed inset-x-0 top-0 z-20 border-b bg-background/70 backdrop-blur-md">
            {isContactPage ? null : (
                <LightTrail className="top-full z-1" story="read" />
            )}
            <Button
                asChild
                className="absolute inset-s-4 -top-20 z-10 focus-visible:top-3"
            >
                <a href={`#${contentId}`}>{t('skip')}</a>
            </Button>
            <div className="front-gutter flex h-16 items-center gap-1 lg:grid lg:grid-cols-[1fr_auto_1fr]">
                <Link
                    className="front-mark me-auto min-w-0 lg:me-0 lg:justify-self-start"
                    href="/"
                >
                    <Wordmark />
                </Link>
                <nav aria-label={t('label')} className="hidden lg:flex">
                    {links.map(({ id, label }) => (
                        <Button
                            asChild
                            className={NAV_LINK}
                            key={id}
                            size="sm"
                            variant="ghost"
                        >
                            <SectionLink
                                aria-current={!isContactPage && section === id}
                                id={id}
                                isContactPage={isContactPage}
                            >
                                {t(label)}
                                {isContactPage ? null : (
                                    <span
                                        aria-hidden
                                        className="front-milestone"
                                        data-for={id}
                                        data-story="milestone"
                                    />
                                )}
                            </SectionLink>
                        </Button>
                    ))}
                </nav>
                <div className="-me-2.5 flex items-center lg:justify-self-end">
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <Button
                                aria-label={t('menu')}
                                className={`${PLAIN} size-9 lg:hidden`}
                                size="icon"
                                variant="ghost"
                            >
                                <MenuIcon />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {links.map(({ id, label }) => (
                                <DropdownMenuItem asChild key={id}>
                                    <SectionLink
                                        id={id}
                                        isContactPage={isContactPage}
                                    >
                                        {t(label)}
                                    </SectionLink>
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                        asChild
                        className={`${PLAIN} size-9 aria-[current=page]:text-foreground`}
                        size="icon"
                        variant="ghost"
                    >
                        <Link
                            aria-current={isContactPage ? 'page' : undefined}
                            aria-label={t('contact')}
                            href={CONTACT_PATH}
                            title={t('contact')}
                        >
                            <MailIcon />
                        </Link>
                    </Button>
                    <AccountMenu alignOffset={10}>
                        <Button
                            aria-label={account('label')}
                            className={`${PLAIN} size-9`}
                            size="icon"
                            variant="ghost"
                        >
                            <UserRoundIcon />
                        </Button>
                    </AccountMenu>
                </div>
            </div>
        </header>
    );
}

function SectionLink({
    children,
    id,
    isContactPage,
    ...anchor
}: Omit<ComponentProps<'a'>, 'href' | 'id'> & {
    readonly id: string;
    readonly isContactPage: boolean;
}) {
    return isContactPage ? (
        <Link {...anchor} href={{ hash: id, pathname: '/' }}>
            {children}
        </Link>
    ) : (
        <a {...anchor} href={`#${id}`}>
            {children}
        </a>
    );
}
