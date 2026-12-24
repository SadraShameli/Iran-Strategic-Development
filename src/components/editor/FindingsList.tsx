'use client';

import { WandSparklesIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { CheckProblem } from '~/components/editor/BookApi';

import { SeverityIcon } from '~/components/overview/severity';
import { Button } from '~/components/ui/button';
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemMedia,
    ItemTitle,
} from '~/components/ui/item';
import { ScrollArea } from '~/components/ui/scroll-area';
import { BookCheckCode } from '~/lib/book/checks/bookCheckCodes';
import { findingText } from '~/lib/i18n/findingText';
import { useFormat } from '~/lib/i18n/useFormat';

export interface FindingsListProps {
    readonly canFixLetters: boolean;
    readonly onFixLetters: () => void;
    readonly onGoTo: (line: number) => void;
    readonly problems: readonly CheckProblem[];
}

const FIXABLE_CODE: string = BookCheckCode.ArabicLetters;

export function FindingsList({
    canFixLetters,
    onFixLetters,
    onGoTo,
    problems,
}: FindingsListProps) {
    const t = useTranslations('checks');
    const format = useFormat();
    if (problems.length === 0) return null;
    return (
        <section
            aria-label={t('draft.title')}
            className="shrink-0 border-t bg-background"
        >
            <ScrollArea className="*:data-[slot=scroll-area-viewport]:max-h-36">
                <ul className="flex flex-col py-1">
                    {problems.map((problem, index) => {
                        const { line } = problem;
                        return (
                            <li
                                key={`${String(index)}-${problem.code}-${String(line)}`}
                            >
                                <Item
                                    className="gap-3 rounded-none px-3 py-1.5"
                                    size="sm"
                                >
                                    <ItemMedia>
                                        <SeverityIcon
                                            severity={problem.severity}
                                        />
                                    </ItemMedia>
                                    <ItemContent className="min-w-40 gap-0">
                                        <ItemTitle className="w-full font-normal">
                                            {findingText(problem, t)}
                                        </ItemTitle>
                                        {line === undefined ? null : (
                                            <ItemDescription className="text-xs">
                                                {t('draft.line', {
                                                    line: format.number(line),
                                                })}
                                            </ItemDescription>
                                        )}
                                    </ItemContent>
                                    <ItemActions>
                                        {canFixLetters &&
                                        problem.code === FIXABLE_CODE ? (
                                            <Button
                                                onClick={onFixLetters}
                                                size="sm"
                                                variant="outline"
                                            >
                                                <WandSparklesIcon />
                                                {t('draft.fixLetters')}
                                            </Button>
                                        ) : null}
                                        {line === undefined ? null : (
                                            <Button
                                                onClick={() => {
                                                    onGoTo(line);
                                                }}
                                                size="sm"
                                                variant="ghost"
                                            >
                                                {t('draft.goToLine')}
                                            </Button>
                                        )}
                                    </ItemActions>
                                </Item>
                            </li>
                        );
                    })}
                </ul>
            </ScrollArea>
        </section>
    );
}
