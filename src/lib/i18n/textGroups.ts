import type { Messages } from '~/lib/i18n/messages';

export type SomeTexts = {
    readonly [Group in TextGroup]?: Partial<Messages[Group]>;
};

type TextGroup = keyof Messages;

type TextPart = {
    [Group in TextGroup]: `${Group}.${keyof Messages[Group] & string}` | Group;
}[TextGroup];

export const SITE_TEXTS = [
    'access',
    'common',
    'front.closing',
    'front.nav',
] as const satisfies readonly TextPart[];

export const FRAME_TEXTS = [
    'access',
    'checks',
    'common',
    'dashboard',
    'editor.addEntry',
    'editor.edits',
    'editor.entry',
    'editor.menu',
    'editor.picker',
    'editor.place',
    'search',
    'snapshot',
    'table',
] as const satisfies readonly TextPart[];

export const PAGE_TEXTS = {
    book: ['book'],
    contact: ['contact'],
    dashboard: ['overview'],
    edit: ['book', 'editor'],
    front: ['front'],
    research: ['book', 'research'],
} as const satisfies Readonly<Record<string, readonly TextGroup[]>>;

export type PageWithTexts = keyof typeof PAGE_TEXTS;

export function pickTexts(
    messages: Messages,
    parts: readonly TextPart[],
): SomeTexts {
    const picked: Record<string, object> = {};
    for (const part of parts) {
        const [group = '', section] = part.split('.', 2);
        const texts: object = messages[group as TextGroup];
        picked[group] =
            section === undefined
                ? texts
                : {
                      ...picked[group],
                      ...Object.fromEntries(
                          Object.entries(texts).filter(
                              ([name]) => name === section,
                          ),
                      ),
                  };
    }
    return picked;
}
