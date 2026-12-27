import { cn } from 'cn';
import {
    type CSSProperties,
    Fragment,
    type ReactNode,
    useCallback,
} from 'react';

import { MissingPicture } from '~/components/research/MissingPicture';
import { ResearchTable } from '~/components/research/ResearchTable';
import { ContentLabel, SideScroller } from '~/components/research/SideScroller';
import { FoundWord } from '~/components/search/FoundWord';
import {
    InlineKind,
    inlineLines,
    type InlineToken,
    pictureName,
} from '~/lib/book/research/researchInline';
import {
    GroupKind,
    type ResearchGroup,
} from '~/lib/book/research/researchLayout';
import { lineAnchor } from '~/lib/book/research/researchLocation';
import { matchRanges } from '~/lib/book/search/snippets';
import { textDirection } from '~/lib/book/textDirection';
import { TextDirection } from '~/lib/i18n/Locale';

export interface LineAnchor {
    readonly 'data-opened': true | undefined;
    readonly id: string;
}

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

const COLUMN = 'mx-auto max-w-text wrap-anywhere';
const OPENED =
    'data-opened:relative data-opened:isolate data-opened:before:pointer-events-none data-opened:before:absolute data-opened:before:-inset-y-1.5 data-opened:before:-end-2 data-opened:before:start-(--band-start,-0.5rem) data-opened:before:-z-10 data-opened:before:rounded-lg data-opened:before:border-2 data-opened:before:border-highlight data-opened:before:bg-highlight/25';
const BAND_REM = 0.25;
const MARKER_REM = 1;
const REM_PER_DIGIT = 0.65;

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

function GroupView({
    group,
    highlight,
    onHeading,
    target,
}: Readonly<{
    group: ResearchGroup;
    highlight: null | RegExp;
    onHeading?:
        | ((heading: number, element: HTMLElement | null) => void)
        | undefined;
    target: null | number;
}>) {
    const anchor = (line: number) => ({
        'data-opened': line === target || undefined,
        id: lineAnchor(line),
    });
    const { direction } = group;
    switch (group.kind) {
        case GroupKind.Break: {
            return (
                <hr
                    className={cn(COLUMN, 'my-8 overflow-visible', OPENED)}
                    {...anchor(group.line)}
                />
            );
        }
        case GroupKind.Code: {
            return (
                <SideScroller
                    className={cn(COLUMN, 'my-4 rounded-md', OPENED)}
                    direction={TextDirection.LeftToRight}
                    label={ContentLabel.Code}
                    {...anchor(group.line)}
                >
                    <pre className="w-max min-w-full bg-muted p-3 font-mono text-sm/6">
                        <code>
                            {group.source.split('\n').map((line, index) => (
                                <Fragment key={String(index)}>
                                    {index > 0 ? '\n' : null}
                                    <Marked highlight={highlight} text={line} />
                                </Fragment>
                            ))}
                        </code>
                    </pre>
                </SideScroller>
            );
        }
        case GroupKind.Heading: {
            return (
                <HeadingView
                    anchor={anchor(group.line)}
                    direction={direction}
                    heading={group.heading}
                    highlight={highlight}
                    level={group.level}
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
                        COLUMN,
                        'my-4 flex flex-col gap-1.5',
                        markerStyle(group.ordered, direction),
                    )}
                    dir={direction}
                    style={markerSpace(group.items)}
                >
                    {group.items.map((item) => (
                        <li
                            className={cn('leading-8', OPENED)}
                            {...anchor(item.line)}
                            key={item.line}
                            style={
                                item.depth > 0
                                    ? {
                                          marginInlineStart: `${String(item.depth * 1.5)}rem`,
                                      }
                                    : undefined
                            }
                            value={item.number ?? undefined}
                        >
                            <Inline
                                direction={direction}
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
                    className={cn(COLUMN, 'my-4 leading-8', OPENED)}
                    dir={direction}
                    {...anchor(group.line)}
                >
                    <Inline
                        direction={direction}
                        highlight={highlight}
                        source={group.source}
                    />
                </p>
            );
        }
        case GroupKind.Quote: {
            return (
                <blockquote
                    className={cn(
                        COLUMN,
                        'my-5 flex flex-col gap-3 border-s-4 border-primary/30 ps-4 text-foreground/85',
                    )}
                    dir={direction}
                >
                    {group.paragraphs.map((paragraph) => (
                        <p
                            className={cn('leading-8', OPENED)}
                            {...anchor(paragraph.line)}
                            key={paragraph.line}
                        >
                            <Inline
                                direction={direction}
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
                <ResearchTable
                    anchor={anchor}
                    renderCell={(source) => (
                        <Inline
                            direction={direction}
                            highlight={highlight}
                            source={source}
                        />
                    )}
                    table={group}
                />
            );
        }
    }
}

function HeadingView({
    anchor,
    direction,
    heading,
    highlight,
    level,
    onHeading,
    source,
}: Readonly<{
    anchor: LineAnchor;
    direction: TextDirection;
    heading: null | number;
    highlight: null | RegExp;
    level: number;
    onHeading?:
        | ((heading: number, element: HTMLElement | null) => void)
        | undefined;
    source: string;
}>) {
    const register = useCallback(
        (element: HTMLElement | null) => {
            if (heading !== null) onHeading?.(heading, element);
        },
        [heading, onHeading],
    );
    const Tag = HEADING_TAGS[Math.min(level, 4)] ?? 'h6';
    return (
        <Tag
            className={cn(
                COLUMN,
                'scroll-mt-6 leading-normal',
                HEADING_STYLES[Tag],
                OPENED,
            )}
            dir={direction}
            {...anchor}
            ref={register}
        >
            <Inline
                direction={direction}
                highlight={highlight}
                source={source}
            />
        </Tag>
    );
}

function Inline({
    direction,
    highlight,
    source,
}: Readonly<{
    direction: TextDirection;
    highlight: null | RegExp;
    source: string;
}>) {
    return inlineLines(source).map((line, index) => {
        const own = textDirection(line.text) ?? direction;
        const tokens = <Tokens highlight={highlight} tokens={line.tokens} />;
        return (
            <Fragment key={String(index)}>
                {index > 0 ? <br /> : null}
                {own === direction ? tokens : <bdi dir={own}>{tokens}</bdi>}
            </Fragment>
        );
    });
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
            <FoundWord key={`${String(highlight)}:${String(range.start)}`}>
                {text.slice(range.start, range.end)}
            </FoundWord>,
        );
        cursor = range.end;
    }
    if (cursor === 0) return text;
    if (cursor < text.length) parts.push(text.slice(cursor));
    return parts;
}

function markerSpace(
    items: readonly { readonly number: null | number }[],
): CSSProperties & Record<`--${string}`, string> {
    const digits = Math.max(
        1,
        ...items.map((item) => String(item.number ?? '').length),
    );
    const space = MARKER_REM + digits * REM_PER_DIGIT;
    return {
        '--band-start': `${String(-space - BAND_REM)}rem`,
        paddingInlineStart: `${String(space)}rem`,
    };
}

function markerStyle(isOrdered: boolean, direction: TextDirection): string {
    if (!isOrdered) return 'list-disc';
    return direction === TextDirection.RightToLeft
        ? 'list-[persian]'
        : 'list-decimal';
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
                        <Marked highlight={highlight} text={token.text} />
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
                const name = pictureName(token.alt);
                return (
                    <MissingPicture key={key}>
                        {name === null ? null : (
                            <Marked highlight={highlight} text={name} />
                        )}
                    </MissingPicture>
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
