import {
    BookOpenIcon,
    MessageSquareTextIcon,
    SearchXIcon,
    TrendingUpIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';

const VERBS = [
    'reads',
    'asks',
    'discusses',
    'experiments',
    'collects',
    'compares',
    'explains',
] as const;

const LESSONS = [
    { icon: BookOpenIcon, text: 'learned' },
    { icon: SearchXIcon, text: 'mistake' },
    { icon: MessageSquareTextIcon, text: 'feedback' },
    { icon: TrendingUpIcon, text: 'next' },
] as const;

export function Evening() {
    const t = useTranslations('front.evening');
    return (
        <div className="front-gutter bg-background py-[14vh]">
            <SectionHeading className="front-enter mx-auto mb-14 max-w-[17em] text-center">
                {t.rich('heading', MARKS)}
            </SectionHeading>
            <ul className="grid grid-cols-2 border-s border-t lg:grid-cols-4">
                {LESSONS.map(({ icon: Icon, text }) => (
                    <li
                        className="group relative overflow-clip border-e border-b px-5 py-7 lg:px-9 lg:py-10"
                        key={text}
                    >
                        <span className="absolute inset-0 bg-linear-to-t from-accent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                        <Icon className="relative size-6 text-muted-foreground" />
                        <span className="absolute inset-s-0 mt-4.5 h-5 w-1 rounded-e-full bg-border transition-all duration-300 group-hover:h-7 group-hover:bg-foreground" />
                        <p className="relative mt-4 text-lg font-semibold transition-transform duration-300 group-hover:translate-x-1.5 rtl:group-hover:-translate-x-1.5">
                            {t(text)}
                        </p>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function School() {
    const t = useTranslations('front.school');
    return (
        <div className="h-[420vh]" data-story="school">
            <div className="front-gutter sticky top-0 grid h-svh content-center items-center gap-4 overflow-clip pt-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
                <div>
                    <SectionHeading>{t.rich('heading', MARKS)}</SectionHeading>
                    <p className="mt-4 max-w-140 text-lg/loose text-muted-foreground">
                        {t('lead')}
                    </p>
                </div>
                <div className="front-window relative h-[46vh] overflow-clip lg:h-[min(66vh,35rem)]">
                    <ol
                        className="front-verbs absolute inset-x-0 top-1/2 text-[clamp(1.45rem,3vw,2.75rem)] font-medium whitespace-nowrap"
                        data-story="verbs"
                    >
                        {VERBS.map((verb) => (
                            <li
                                className="front-verb flex h-[2.1em] items-center gap-[0.55em]"
                                data-story="verb"
                                key={verb}
                            >
                                {t(`verbs.${verb}`)}
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
        </div>
    );
}
