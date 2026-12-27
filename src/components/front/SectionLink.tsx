'use client';

import type { ComponentProps } from 'react';

import { FrontSection } from '~/components/front/sections';
import { Link } from '~/lib/i18n/navigation';

export type FrontSectionName =
    'horizons' | 'lands' | 'plan' | 'problem' | 'school';

export const SECTION_LINKS: readonly {
    readonly id: string;
    readonly label: FrontSectionName;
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
}: Omit<ComponentProps<'a'>, 'href' | 'id'> & {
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
