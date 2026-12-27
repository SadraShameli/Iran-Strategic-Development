import type { Messages } from '~/lib/i18n/messages';

type TextGroup = keyof Messages;

export const FRAME_TEXTS = [
    'access',
    'checks',
    'common',
    'dashboard',
    'editor',
    'search',
    'snapshot',
    'table',
] as const satisfies readonly TextGroup[];

export const PAGE_TEXTS = {
    book: ['book'],
    dashboard: ['overview'],
    edit: ['book'],
    research: ['book', 'research'],
} as const satisfies Readonly<Record<string, readonly TextGroup[]>>;

export type PageWithTexts = keyof typeof PAGE_TEXTS;

export function pickTexts(
    messages: Messages,
    groups: readonly TextGroup[],
): Partial<Messages> {
    return Object.fromEntries(groups.map((group) => [group, messages[group]]));
}
