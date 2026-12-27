'use client';

import type { ComponentProps } from 'react';

import type { MessageKey } from '~/lib/i18n/Translator';

import { FrontSection } from '~/components/front/sections';
import { Link } from '~/lib/i18n/navigation';

export const SECTION_LINKS: readonly {
    readonly id: string;
    readonly label: MessageKey<'front.nav'>;
}[] = [
    { id: FrontSection.Problem, label: 'problem' },
    { id: FrontSection.School, label: 'school' },
    { id: FrontSection.Lands, label: 'lands' },
    { id: FrontSection.Plan, label: 'plan' },
    { id: FrontSection.Horizons, label: 'horizons' },
];

export function SectionLink({
    children,
    hasStory,
    id,
    ...anchor
}: Pick<ComponentProps<'a'>, 'aria-current' | 'children'> & {
    readonly hasStory: boolean;
    readonly id: string;
}) {
    return hasStory ? (
        <a {...anchor} href={`#${id}`}>
            {children}
        </a>
    ) : (
        <Link {...anchor} href={`/#${id}`}>
            {children}
        </Link>
    );
}
