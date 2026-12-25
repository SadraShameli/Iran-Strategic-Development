'use client';

import {
    ChevronDownIcon,
    ChevronUpIcon,
    ReplaceIcon,
    SearchIcon,
    XIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, useEffect, useRef } from 'react';

import type { TextSearch } from '~/components/editor/useTextSearch';

import { MOST_COUNTED, type TextMatches } from '~/components/editor/textSearch';
import { typedDirection } from '~/components/search/typedDirection';
import { Button } from '~/components/ui/button';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import { IconTooltip } from '~/components/ui/tooltip';
import { useFormat } from '~/lib/i18n/useFormat';

export interface EditorSearchBarProps {
    readonly canReplace: boolean;
    readonly search: Pick<
        TextSearch,
        | 'close'
        | 'find'
        | 'matches'
        | 'next'
        | 'previous'
        | 'query'
        | 'replace'
        | 'replaceAll'
        | 'replaceWith'
    >;
}

export function EditorSearchBar({ canReplace, search }: EditorSearchBarProps) {
    const t = useTranslations('editor.search');
    const inputRef = useRef<HTMLInputElement>(null);
    const { matches, query } = search;
    const { replacement, words } = query;
    const hasMatches = matches !== null && matches.count > 0;

    useEffect(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
    }, []);

    const closeOnEscape = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        search.close();
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        closeOnEscape(event);
        if (event.key !== 'Enter') return;
        event.preventDefault();
        if (event.shiftKey) search.previous();
        else search.next();
    };

    return (
        <div className="@container shrink-0 border-b" role="search">
            <div className="flex max-w-2xl flex-col gap-2 toolbar-inset py-2 short:py-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 @md:flex-nowrap">
                    <InputGroup>
                        <InputGroupInput
                            aria-label={t('label')}
                            className="min-w-0 font-persian"
                            dir={typedDirection(words)}
                            onChange={(event) => {
                                search.find(event.target.value);
                            }}
                            onKeyDown={onKeyDown}
                            placeholder={t('placeholder')}
                            ref={inputRef}
                            value={words}
                        />
                        <InputGroupAddon className="hidden @sm:flex">
                            <SearchIcon />
                        </InputGroupAddon>
                        <InputGroupAddon align="inline-end">
                            {canReplace ? (
                                <IconTooltip label={t('showReplace')}>
                                    <InputGroupButton
                                        aria-expanded={replacement !== null}
                                        aria-label={t('showReplace')}
                                        onClick={() => {
                                            search.replaceWith(
                                                replacement === null
                                                    ? ''
                                                    : null,
                                            );
                                        }}
                                        size="icon-xs"
                                    >
                                        <ReplaceIcon />
                                    </InputGroupButton>
                                </IconTooltip>
                            ) : null}
                            <IconTooltip
                                label={t('previous')}
                                shortcut="Shift+Enter"
                            >
                                <InputGroupButton
                                    aria-label={t('previous')}
                                    className="hidden @sm:inline-flex"
                                    disabled={!hasMatches}
                                    onClick={search.previous}
                                    size="icon-xs"
                                >
                                    <ChevronUpIcon />
                                </InputGroupButton>
                            </IconTooltip>
                            <IconTooltip label={t('next')} shortcut="Enter">
                                <InputGroupButton
                                    aria-label={t('next')}
                                    disabled={!hasMatches}
                                    onClick={search.next}
                                    size="icon-xs"
                                >
                                    <ChevronDownIcon />
                                </InputGroupButton>
                            </IconTooltip>
                            <IconTooltip label={t('close')} shortcut="Escape">
                                <InputGroupButton
                                    aria-label={t('close')}
                                    onClick={search.close}
                                    size="icon-xs"
                                >
                                    <XIcon />
                                </InputGroupButton>
                            </IconTooltip>
                        </InputGroupAddon>
                    </InputGroup>
                    <span
                        className="shrink-0 text-sm text-muted-foreground tabular-nums"
                        data-slot="match-count"
                        role="status"
                    >
                        {words.trim() === '' ? null : (
                            <MatchCount matches={matches} />
                        )}
                    </span>
                </div>
                {canReplace && replacement !== null ? (
                    <>
                        <div className="flex flex-wrap items-center gap-2">
                            <InputGroup className="min-w-40 flex-1">
                                <InputGroupInput
                                    aria-label={t('replacement')}
                                    className="font-persian"
                                    dir={typedDirection(replacement)}
                                    onChange={(event) => {
                                        search.replaceWith(event.target.value);
                                    }}
                                    onKeyDown={closeOnEscape}
                                    placeholder={t('replacement')}
                                    value={replacement}
                                />
                            </InputGroup>
                            <Button
                                disabled={!hasMatches}
                                onClick={search.replace}
                                variant="outline"
                            >
                                {t('replace')}
                            </Button>
                            <Button
                                disabled={!hasMatches}
                                onClick={search.replaceAll}
                                variant="outline"
                            >
                                {t('replaceAll')}
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground short:hidden">
                            {t('exact')}
                        </p>
                    </>
                ) : null}
            </div>
        </div>
    );
}

function MatchCount({ matches }: Readonly<{ matches: null | TextMatches }>) {
    const format = useFormat();
    const t = useTranslations('editor.search');
    const { count = 0, current = null } = matches ?? {};
    if (count === 0) return t('none');
    const total = format.count(count);
    if (count >= MOST_COUNTED) return t('many', { total });
    return current === null
        ? total
        : t('count', { current: format.count(current), total });
}
