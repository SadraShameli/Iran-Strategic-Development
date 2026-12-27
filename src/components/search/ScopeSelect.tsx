'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';

import { BookText } from '~/components/book/BookText';
import { LeafSign } from '~/components/entry/EntryBadges';
import { EVERYWHERE } from '~/components/search/searchChoices';
import {
    parseScopeValue,
    scopeValue,
    type SearchFilters,
} from '~/components/search/searchLocation';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from '~/components/ui/select';
import {
    bookGroups,
    type BookLeaf,
    type BookNode,
    type BookScope,
    leafEntry,
    leafKey,
    leafScope,
    scopeKey,
} from '~/lib/book/editing/bookStructure';
import { entryName, entryTitle } from '~/lib/book/labels';
import { EntryKind } from '~/lib/book/snapshot';
import type { MessageKey } from '~/lib/i18n/Translator';
import { useFormat } from '~/lib/i18n/useFormat';

const SCOPE_LABELS: Readonly<Record<BookScope['kind'], MessageKey<'search'>>> =
    {
        [EntryKind.Chapter]: 'scope.chapter',
        [EntryKind.Note]: 'scope.note',
    };

export function ScopeSelect({
    leafByKey,
    onChange,
    scope,
    structure,
}: Readonly<{
    leafByKey: ReadonlyMap<string, BookLeaf>;
    onChange: (scope: SearchFilters['scope']) => void;
    scope: SearchFilters['scope'];
    structure: readonly BookNode[];
}>) {
    const t = useTranslations('search');
    const format = useFormat();
    const current = scope ? leafByKey.get(scopeKey(scope)) : undefined;
    return (
        <Select
            onValueChange={(value) => {
                onChange(parseScopeValue(value));
            }}
            value={scope ? scopeValue(scope) : EVERYWHERE}
        >
            <SelectTrigger
                aria-label={t('scope.label')}
                className={cn(
                    'min-w-36 flex-1 *:data-[slot=select-value]:min-w-0 sm:max-w-72',
                    scope && 'max-sm:basis-full',
                )}
                isWrapping
            >
                <SelectValue>
                    {current ? (
                        <LeafLabel leaf={current} />
                    ) : scope ? (
                        t(SCOPE_LABELS[scope.kind], {
                            number: format.number(scope.number),
                        })
                    ) : (
                        t('scope.everywhere')
                    )}
                </SelectValue>
            </SelectTrigger>
            <SelectContent
                align="start"
                className="max-h-[min(24rem,var(--radix-select-content-available-height))] w-80 max-w-(--radix-select-content-available-width)"
                position="popper"
            >
                <SelectItem value={EVERYWHERE}>
                    {t('scope.everywhere')}
                </SelectItem>
                {bookGroups(structure).map((group) => {
                    const written = group.leaves.filter(
                        (leaf) => !leafEntry(leaf).planned,
                    );
                    return written.length > 0 ? (
                        <SelectGroup key={group.key}>
                            <SelectSeparator />
                            {group.part ? (
                                <SelectLabel>
                                    <BookText text={entryName(group.part)} />
                                </SelectLabel>
                            ) : null}
                            {written.map((leaf) => (
                                <SelectItem
                                    className="[&>span:last-child]:min-w-0"
                                    key={leafKey(leaf)}
                                    value={scopeValue(leafScope(leaf))}
                                >
                                    <LeafLabel leaf={leaf} />
                                </SelectItem>
                            ))}
                        </SelectGroup>
                    ) : null;
                })}
            </SelectContent>
        </Select>
    );
}

function LeafLabel({ leaf }: Readonly<{ leaf: BookLeaf }>) {
    const entry = leafEntry(leaf);
    return (
        <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-4 shrink-0 text-muted-foreground tabular-nums">
                <LeafSign leaf={leaf} />
            </span>
            <BookText
                className="min-w-0 wrap-anywhere"
                text={entryTitle(entry)}
            />
        </span>
    );
}
