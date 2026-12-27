import type { CSSProperties } from 'react';

import {
    BookOpenIcon,
    MessageSquareTextIcon,
    SearchXIcon,
    TrendingUpIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';
import { tieLastWords } from '~/lib/front/tieLastWords';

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

const LIST: CSSProperties & Record<'--rows', number> = {
    '--rows': VERBS.length,
};

export function Evening() {
    const t = useTranslations('front.evening');
    return (
        <div className="front-gutter py-[max(14vh,6rem)]">
            <div data-edge={120} data-story="calm">
                <SectionHeading className="front-enter mx-auto mb-14 max-w-[17em] text-center">
                    {t.rich('heading', MARKS)}
                </SectionHeading>
                <ul className="grid border-s border-t min-[24rem]:grid-cols-2 lg:grid-cols-4">
                    {LESSONS.map(({ icon: Icon, text }) => (
                        <li
                            className="border-e border-b px-4 py-6 sm:px-5 sm:py-7 lg:px-9 lg:py-10"
                            key={text}
                        >
                            <Icon className="size-6 text-muted-foreground" />
                            <p className="mt-4 font-semibold text-balance sm:text-lg">
                                {tieLastWords(t(text))}
                            </p>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

export function School() {
    const t = useTranslations('front.school');
    return (
        <div className="h-[420vh]" data-story="school">
            <div className="front-gutter front-school sticky top-0 h-svh overflow-clip">
                <div data-story="calm">
                    <SectionHeading className="max-[24rem]:text-2xl short:text-2xl">
                        {t.rich('heading', MARKS)}
                    </SectionHeading>
                    <p className="mt-4 max-w-140 text-lg/loose text-pretty text-muted-foreground max-lg:mt-3 max-lg:text-base/7 short:mt-2 short:text-sm/6">
                        {t('lead')}
                    </p>
                </div>
                <div data-story="calm">
                    <div
                        className="front-window"
                        data-story="verbs"
                        style={LIST}
                    >
                        <ol className="front-verbs font-medium">
                            {VERBS.map((verb) => (
                                <li
                                    className="front-verb"
                                    data-story="verb"
                                    key={verb}
                                >
                                    <span className="text-balance">
                                        {t(`verbs.${verb}`)}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            </div>
        </div>
    );
}
