'use client';

import { ChevronDownIcon, CircleCheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { CheckProblem } from '~/components/editor/BookApi';

import { SeverityIcon, worstOf } from '~/components/overview/severity';
import { Button } from '~/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { useFormat } from '~/lib/i18n/useFormat';

export enum EditorPane {
    Page = 'page',
    Text = 'text',
}

export interface EditorStatusBarProps {
    readonly areProblemsOpen: boolean;
    readonly isKept: boolean;
    readonly onPaneChange: (pane: EditorPane) => void;
    readonly onProblemsChange: (areOpen: boolean) => void;
    readonly pane: EditorPane | null;
    readonly problems: null | readonly CheckProblem[];
    readonly problemsId: string;
    readonly words: null | number;
}

const PANES = [EditorPane.Text, EditorPane.Page] as const;
const PANE_NAMES = new Set<string>(PANES);

export function EditorStatusBar({
    areProblemsOpen,
    isKept,
    onPaneChange,
    onProblemsChange,
    pane,
    problems,
    problemsId,
    words,
}: EditorStatusBarProps) {
    const format = useFormat();
    const t = useTranslations('editor');
    const count = problems?.length ?? 0;
    const [first, ...others] = problems ?? [];
    return (
        <div className="@container shrink-0 border-t bg-background text-xs text-muted-foreground">
            <div className="flex h-10 items-center gap-2 px-2 @md:toolbar-inset pointer-coarse:h-12">
                {pane === null ? null : (
                    <ToggleGroup
                        aria-label={t('view.label')}
                        onValueChange={(next) => {
                            if (isPane(next)) onPaneChange(next);
                        }}
                        size="sm"
                        type="single"
                        value={pane}
                        variant="outline"
                    >
                        {PANES.map((name) => (
                            <ToggleGroupItem key={name} value={name}>
                                {t(`view.${name}`)}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                )}
                {problems === null ? null : first === undefined ? (
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                        <CircleCheckIcon className="size-4 text-success" />
                        {t('status.problems', { count, problems: '' })}
                    </span>
                ) : (
                    <Button
                        aria-controls={problemsId}
                        aria-expanded={areProblemsOpen}
                        aria-label={t('status.problems', {
                            count,
                            problems: format.count(count),
                        })}
                        className="group/problems text-foreground"
                        onClick={() => {
                            onProblemsChange(!areProblemsOpen);
                        }}
                        size="sm"
                        variant="ghost"
                    >
                        <SeverityIcon
                            severity={worstOf(
                                first.severity,
                                ...others.map(({ severity }) => severity),
                            )}
                        />
                        <span className="@max-[22rem]:hidden">
                            {t('status.problems', {
                                count,
                                problems: format.count(count),
                            })}
                        </span>
                        <span className="hidden tabular-nums @max-[22rem]:inline">
                            {format.count(count)}
                        </span>
                        <ChevronDownIcon className="-scale-y-100 text-muted-foreground transition-transform group-aria-expanded/problems:scale-y-100" />
                    </Button>
                )}
                {isKept ? (
                    <span className="hidden min-w-0 truncate @3xl:inline">
                        {t('status.kept')}
                    </span>
                ) : null}
                <span
                    className="ms-auto hidden whitespace-nowrap tabular-nums @md:inline"
                    data-slot="word-count"
                >
                    {words === null
                        ? null
                        : t('status.words', {
                              count: words,
                              words: format.count(words),
                          })}
                </span>
            </div>
        </div>
    );
}

function isPane(value: string): value is EditorPane {
    return PANE_NAMES.has(value);
}
