'use client';

import { useTranslations } from 'next-intl';

import type { MessageKey } from '~/lib/i18n/Translator';

import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { EntryKind } from '~/lib/book/snapshot';

const KIND_LABELS = {
    [EntryKind.Chapter]: 'entry.kinds.chapter',
    [EntryKind.Note]: 'entry.kinds.note',
    [EntryKind.Part]: 'entry.kinds.part',
} as const satisfies Record<EntryKind, MessageKey<'editor'>>;

export function KindChoice<Kind extends EntryKind>({
    kind,
    kinds,
    onChange,
}: Readonly<{
    kind: Kind;
    kinds: readonly Kind[];
    onChange: (kind: Kind) => void;
}>) {
    const t = useTranslations('editor');
    const labelOf = (option: EntryKind) => t(KIND_LABELS[option]);
    return (
        <ToggleGroup
            aria-label={t('entry.kind')}
            className="w-full"
            onValueChange={(value) => {
                const chosen = kinds.find((option) => option === value);
                if (chosen !== undefined) onChange(chosen);
            }}
            type="single"
            value={kind}
            variant="outline"
        >
            {kinds.map((option) => (
                <ToggleGroupItem
                    aria-label={labelOf(option)}
                    className="flex-1 dark:data-[state=on]:bg-accent"
                    key={option}
                    value={option}
                >
                    {labelOf(option)}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}
