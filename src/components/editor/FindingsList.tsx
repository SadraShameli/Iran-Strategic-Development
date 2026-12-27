'use client';

import { WandSparklesIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { MarkedText } from '~/components/book/MarkedText';
import type { CheckProblem } from '~/components/editor/BookApi';
import { SeverityLabel } from '~/components/overview/severity';
import { Button } from '~/components/ui/button';
import { ScrollHint } from '~/components/ui/scroll-hint';
import { BookCheckCode } from '~/lib/book/checks/bookCheckCodes';
import { findingText, type NumberedBook } from '~/lib/i18n/findingText';
import { useFormat } from '~/lib/i18n/useFormat';

export interface FindingsListProps {
    readonly book: null | NumberedBook;
    readonly canFixLetters: boolean;
    readonly id: string;
    readonly onFixLetters: () => void;
    readonly onGoTo: (line: number) => void;
    readonly problems: readonly CheckProblem[];
}

const FIXABLE_CODE: string = BookCheckCode.ArabicLetters;
const ROW_CLASS =
    'h-auto min-w-0 flex-1 items-start justify-start gap-3 rounded-none px-3 py-2 text-start font-normal whitespace-normal';

export function FindingsList({
    book,
    canFixLetters,
    id,
    onFixLetters,
    onGoTo,
    problems,
}: FindingsListProps) {
    const t = useTranslations('checks');
    return (
        <section
            aria-label={t('draft.title')}
            className="@container max-h-[min(14rem,35svh)] shrink-0 overflow-y-auto border-t bg-popover"
            id={id}
        >
            <ScrollHint>
                <ul className="flex flex-col py-1">
                    {problems.map((problem, index) => (
                        <li
                            className="flex items-center gap-2 pe-3"
                            key={`${String(index)}-${problem.code}-${String(problem.line)}`}
                        >
                            <Finding
                                book={book}
                                onGoTo={onGoTo}
                                problem={problem}
                            />
                            {canFixLetters && problem.code === FIXABLE_CODE ? (
                                <Button
                                    onClick={onFixLetters}
                                    size="sm"
                                    variant="outline"
                                >
                                    <WandSparklesIcon />
                                    {t('draft.fixLetters')}
                                </Button>
                            ) : null}
                        </li>
                    ))}
                </ul>
            </ScrollHint>
        </section>
    );
}

function Finding({
    book,
    onGoTo,
    problem,
}: Readonly<{
    book: null | NumberedBook;
    onGoTo: (line: number) => void;
    problem: CheckProblem;
}>) {
    const format = useFormat();
    const t = useTranslations('checks');
    const { line } = problem;
    const text = (
        <>
            <span className="flex min-w-0 flex-1 flex-col gap-x-3 gap-y-0.5 @lg:flex-row">
                <span className="shrink-0 @lg:w-30">
                    <SeverityLabel severity={problem.severity} />
                </span>
                <span className="min-w-0 flex-1 wrap-anywhere">
                    <MarkedText text={findingText(problem, t, book)} />
                </span>
            </span>
        </>
    );
    if (line === undefined) {
        return (
            <div className="flex flex-1 gap-3 px-3 py-2 text-sm">{text}</div>
        );
    }
    return (
        <Button
            className={ROW_CLASS}
            onClick={() => {
                onGoTo(line);
            }}
            variant="ghost"
        >
            {text}
            <span className="mt-0.5 shrink-0 text-xs text-muted-foreground">
                <span className="sr-only">{t('draft.goToLine')}: </span>
                {t('draft.line', { line: format.number(line) })}
            </span>
        </Button>
    );
}
