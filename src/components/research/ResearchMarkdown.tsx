import { cn } from 'cn';
import { Fragment, type ReactNode, useCallback } from 'react';

import {
    InlineKind,
    type InlineToken,
    inlineTokens,
} from '~/lib/book/research/researchInline';
import {
    type CellAlignment,
    GroupKind,
    type ResearchGroup,
} from '~/lib/book/research/researchLayout';
import { matchRanges } from '~/lib/book/search/snippets';

export interface ResearchGroupsProps {
    readonly groups: readonly ResearchGroup[];
    readonly highlight: null | RegExp;
    readonly onHeading?: (heading: number, element: HTMLElement | null) => void;
    readonly target: null | number;
}

type HeadingTag = 'h3' | 'h4' | 'h5' | 'h6';

const HEADING_TAGS: readonly HeadingTag[] = ['h3', 'h3', 'h4', 'h5', 'h6'];

const HEADING_STYLES: Readonly<Record<HeadingTag, string>> = {
    h3: 'mt-10 mb-4 text-2xl font-bold',
    h4: 'mt-8 mb-3 text-xl font-bold',
    h5: 'mt-6 mb-3 text-lg font-semibold',
    h6: 'mt-5 mb-2 text-base font-semibold',
};

const TARGET = 'rounded-md bg-highlight/25 ring-2 ring-highlight';

export function lineAnchor(line: number): string {
    return `line-${String(line)}`;
}

export function ResearchGroups({
    groups,
    highlight,
    onHeading,
    target,
}: ResearchGroupsProps) {
    return groups.map((group) => (
        <GroupView
            group={group}
            highlight={highlight}
            key={group.line}
            onHeading={onHeading}
            target={target}
        />
    ));
}

function alignmentStyle(alignment: CellAlignment | undefined) {
    return alignment ? { textAlign: alignment } : undefined;
}

function GroupView({
    group,
    highlight,
    onHeading,
    target,
}: Readonly<{
    group: ResearchGroup;
    highlight: null | RegExp;
    onHeading?: (heading: number, element: HTMLElement | null) => void;
    target: null | number;
}>) {
    const marked = (line: number) => (line === target ? TARGET : undefined);
    switch (group.kind) {
        case GroupKind.Break: {
            return <hr className="my-8" id={lineAnchor(group.line)} />;
        }
        case GroupKind.Code: {
            return (
                <pre
                    className={cn(
                        'my-4 overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm/6',
                        marked(group.line),
                    )}
                    dir="ltr"
                    id={lineAnchor(group.line)}
                >
                    <code>{group.source}</code>
                </pre>
            );
        }
        case GroupKind.Heading: {
            return (
                <HeadingView
                    className={marked(group.line)}
                    heading={group.heading}
                    highlight={highlight}
                    level={group.level}
                    line={group.line}
                    onHeading={onHeading}
                    source={group.source}
                />
            );
        }
        case GroupKind.List: {
            const List = group.ordered ? 'ol' : 'ul';
            return (
                <List
                    className={cn(
                        'my-4 flex flex-col gap-1.5 ps-6',
                        group.ordered ? 'list-decimal' : 'list-disc',
                    )}
                >
                    {group.items.map((item) => (
                        <li
                            className={cn('leading-8', marked(item.line))}
                            id={lineAnchor(item.line)}
                            key={item.line}
                            style={
                                item.depth > 0
                                    ? {
                                          marginInlineStart: `${String(item.depth * 1.5)}rem`,
                                      }
                                    : undefined
                            }
                        >
                            <Inline
                                highlight={highlight}
                                source={item.source}
                            />
                        </li>
                    ))}
                </List>
            );
        }
        case GroupKind.Paragraph: {
            return (
                <p
                    className={cn('my-4 leading-8', marked(group.line))}
                    id={lineAnchor(group.line)}
                >
                    <Inline highlight={highlight} source={group.source} />
                </p>
            );
        }
        case GroupKind.Quote: {
            return (
                <blockquote className="my-5 flex flex-col gap-3 border-s-4 border-primary/30 ps-4 text-foreground/85">
                    {group.paragraphs.map((paragraph) => (
                        <p
                            className={cn('leading-8', marked(paragraph.line))}
                            id={lineAnchor(paragraph.line)}
                            key={paragraph.line}
                        >
                            <Inline
                                highlight={highlight}
                                source={paragraph.source}
                            />
                        </p>
                    ))}
                </blockquote>
            );
        }
        case GroupKind.Table: {
            return (
                <div className="my-5 overflow-x-auto rounded-md border">
                    <table
                        className="w-full border-collapse text-sm"
                        id={lineAnchor(group.line)}
                    >
                        <thead className="bg-muted/60">
                            <tr className={marked(group.line)}>
                                {group.header.map((cell, index) => (
                                    <th
                                        className="border-b px-3 py-2 text-start font-semibold"
                                        key={`${String(index)}-${cell}`}
                                        style={alignmentStyle(
                                            group.alignments[index],
                                        )}
                                    >
                                        <Inline
                                            highlight={highlight}
                                            source={cell}
                                        />
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {group.rows.map((row) => (
                                <tr
                                    className={cn(
                                        'border-b last:border-b-0',
                                        marked(row.line),
                                    )}
                                    id={lineAnchor(row.line)}
                                    key={row.line}
                                >
                                    {row.cells.map((cell, index) => (
                                        <td
                                            className="px-3 py-2 align-top leading-7"
                                            key={`${String(index)}-${cell}`}
                                            style={alignmentStyle(
                                                group.alignments[index],
                                            )}
                                        >
                                            <Inline
                                                highlight={highlight}
                                                source={cell}
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
        }
    }
}

function HeadingView({
    className,
    heading,
    highlight,
    level,
    line,
    onHeading,
    source,
}: Readonly<{
    className: string | undefined;
    heading: number;
    highlight: null | RegExp;
    level: number;
    line: number;
    onHeading?: (heading: number, element: HTMLElement | null) => void;
    source: string;
}>) {
    const register = useCallback(
        (element: HTMLElement | null) => {
            onHeading?.(heading, element);
        },
        [heading, onHeading],
    );
    const Tag = HEADING_TAGS[Math.min(level, 4)] ?? 'h6';
    return (
        <Tag
            className={cn(
                'scroll-mt-6 leading-normal',
                HEADING_STYLES[Tag],
                className,
            )}
            id={lineAnchor(line)}
            ref={register}
        >
            <Inline highlight={highlight} source={source} />
        </Tag>
    );
}

function Inline({
    highlight,
    source,
}: Readonly<{ highlight: null | RegExp; source: string }>) {
    return <Tokens highlight={highlight} tokens={inlineTokens(source)} />;
}

function Marked({
    highlight,
    text,
}: Readonly<{ highlight: null | RegExp; text: string }>) {
    if (highlight === null) return text;
    const parts: ReactNode[] = [];
    let cursor = 0;
    for (const range of matchRanges(highlight, text)) {
        if (range.start === range.end) continue;
        if (range.start > cursor) parts.push(text.slice(cursor, range.start));
        parts.push(
            <mark
                className="rounded-[3px] bg-highlight box-decoration-clone text-highlight-foreground"
                key={range.start}
            >
                {text.slice(range.start, range.end)}
            </mark>,
        );
        cursor = range.end;
    }
    if (cursor === 0) return text;
    if (cursor < text.length) parts.push(text.slice(cursor));
    return parts;
}

function Tokens({
    highlight,
    tokens,
}: Readonly<{ highlight: null | RegExp; tokens: readonly InlineToken[] }>) {
    return tokens.map((token, index) => {
        const key = `${String(index)}-${token.kind}`;
        switch (token.kind) {
            case InlineKind.Break: {
                return <br key={key} />;
            }
            case InlineKind.Code: {
                return (
                    <code
                        className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]"
                        dir="auto"
                        key={key}
                    >
                        {token.text}
                    </code>
                );
            }
            case InlineKind.Emphasis: {
                return (
                    <em key={key}>
                        <Tokens highlight={highlight} tokens={token.children} />
                    </em>
                );
            }
            case InlineKind.Image: {
                return (
                    <span className="text-muted-foreground" key={key}>
                        [{token.alt || '…'}]
                    </span>
                );
            }
            case InlineKind.Link: {
                return token.href === null ? (
                    <span key={key}>
                        <Tokens highlight={highlight} tokens={token.children} />
                    </span>
                ) : (
                    <a
                        className="font-medium text-primary underline underline-offset-4"
                        href={token.href}
                        key={key}
                        rel="noreferrer noopener"
                        target="_blank"
                    >
                        <Tokens highlight={highlight} tokens={token.children} />
                    </a>
                );
            }
            case InlineKind.Strike: {
                return (
                    <del key={key}>
                        <Tokens highlight={highlight} tokens={token.children} />
                    </del>
                );
            }
            case InlineKind.Strong: {
                return (
                    <strong key={key}>
                        <Tokens highlight={highlight} tokens={token.children} />
                    </strong>
                );
            }
            case InlineKind.Text: {
                return (
                    <Fragment key={key}>
                        <Marked highlight={highlight} text={token.text} />
                    </Fragment>
                );
            }
        }
    });
}
