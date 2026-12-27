'use client';

import { MailIcon, MenuIcon, UserRoundIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps } from 'react';

import { AccountMenu } from '~/components/access/AccountMenu';
import { MENU_PANEL, MENU_ROW } from '~/components/access/menuLook';
import { Wordmark } from '~/components/brand/Wordmark';
import { HeaderButton, PLAIN } from '~/components/front/HeaderButton';
import { LightTrail } from '~/components/front/LightTrail';
import { FrontSection } from '~/components/front/sections';
import { useStoryValue } from '~/components/front/StoryProvider';
import { type PlanPresence, WhenPlanned } from '~/components/front/WhenPlanned';
import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useIsScreen } from '~/hooks/useIsScreen';
import { Link, usePathname } from '~/lib/i18n/navigation';
import { CONTACT_PATH } from '~/lib/site/contact';

const NAV_LINK = `${PLAIN} relative h-8 px-3 text-sm aria-current:text-foreground lg:max-xl:px-2`;
const TOUCH = '(pointer: coarse)';
const UNDER_THE_LINE = { alignOffset: 10, sideOffset: 22 };
const UNDER_THE_LINE_ON_TOUCH = { alignOffset: 14, sideOffset: 18 };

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

interface HeaderProps {
    readonly contentId: string;
    readonly hasPlan?: PlanPresence;
}

export function FrontHeader({
    hasStory = false,
    ...props
}: HeaderProps & { readonly hasStory?: boolean }) {
    return hasStory ? <StoryHeader {...props} /> : <Header {...props} />;
}

function Header({
    contentId,
    hasPlan = true,
    section,
}: HeaderProps & { readonly section?: string }) {
    const t = useTranslations('front.nav');
    const account = useTranslations('access.menu');
    const pathname = usePathname();
    const placement = useIsScreen(TOUCH)
        ? UNDER_THE_LINE_ON_TOUCH
        : UNDER_THE_LINE;
    const hasStory = section !== undefined;
    const presenceOf = (label: FrontSectionName): PlanPresence =>
        label === 'plan' ? hasPlan : true;
    return (
        <header className="fixed inset-x-0 top-0 z-20 border-b bg-background">
            {hasStory ? (
                <LightTrail
                    className="top-full z-1 [--room-after:var(--front-gutter)]"
                    story="read"
                />
            ) : null}
            <Button
                asChild
                className="absolute inset-s-(--front-gutter) -top-20 z-10 focus-visible:top-[calc(100%+0.75rem)]"
            >
                <a href={`#${contentId}`}>{t('skip')}</a>
            </Button>
            <div className="front-gutter flex h-16 items-center gap-1 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <Link
                    className="me-auto flex min-w-0 items-center lg:me-0 lg:max-w-full lg:justify-self-start pointer-coarse:min-h-11"
                    href="/"
                >
                    <Wordmark />
                </Link>
                <nav aria-label={t('label')} className="hidden lg:flex">
                    {LINKS.map(({ id, label }) => (
                        <WhenPlanned hasPlan={presenceOf(label)} key={id}>
                            <Button
                                asChild
                                className={NAV_LINK}
                                size="sm"
                                variant="ghost"
                            >
                                <SectionLink
                                    aria-current={section === id}
                                    hasStory={hasStory}
                                    id={id}
                                >
                                    {t(label)}
                                    {hasStory ? (
                                        <span
                                            aria-hidden
                                            className="front-milestone"
                                            data-for={id}
                                            data-story="milestone"
                                        />
                                    ) : null}
                                </SectionLink>
                            </Button>
                        </WhenPlanned>
                    ))}
                </nav>
                <div className="-me-2.5 flex items-center lg:justify-self-end pointer-coarse:-me-3.5">
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <HeaderButton
                                className="lg:hidden"
                                label={t('menu')}
                            >
                                <MenuIcon />
                            </HeaderButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className={MENU_PANEL}
                            {...placement}
                        >
                            {LINKS.map(({ id, label }) => (
                                <WhenPlanned
                                    hasPlan={presenceOf(label)}
                                    key={id}
                                >
                                    <DropdownMenuItem
                                        asChild
                                        className={MENU_ROW}
                                    >
                                        <SectionLink
                                            aria-current={
                                                section === id
                                                    ? true
                                                    : undefined
                                            }
                                            hasStory={hasStory}
                                            id={id}
                                        >
                                            {t(label)}
                                        </SectionLink>
                                    </DropdownMenuItem>
                                </WhenPlanned>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <HeaderButton
                        asChild
                        className="aria-[current=page]:text-foreground"
                        label={t('contact')}
                    >
                        <Link
                            aria-current={
                                pathname === CONTACT_PATH ? 'page' : undefined
                            }
                            href={CONTACT_PATH}
                        >
                            <MailIcon />
                        </Link>
                    </HeaderButton>
                    <AccountMenu {...placement}>
                        <HeaderButton label={account('label')}>
                            <UserRoundIcon />
                        </HeaderButton>
                    </AccountMenu>
                </div>
            </div>
        </header>
    );
}

function SectionLink({
    children,
    hasStory,
    id,
    ...anchor
}: Omit<ComponentProps<'a'>, 'href' | 'id'> & {
    readonly hasStory: boolean;
    readonly id: string;
}) {
    return hasStory ? (
        <a {...anchor} href={`#${id}`}>
            {children}
        </a>
    ) : (
        <Link {...anchor} href={{ hash: id, pathname: '/' }}>
            {children}
        </Link>
    );
}

function StoryHeader(props: HeaderProps) {
    const section = useStoryValue((snapshot) => snapshot.section);
    return <Header {...props} section={section} />;
}
