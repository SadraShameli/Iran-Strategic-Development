export enum InlineKind {
    Break = 'break',
    Code = 'code',
    Emphasis = 'emphasis',
    Image = 'image',
    Link = 'link',
    Strike = 'strike',
    Strong = 'strong',
    Text = 'text',
}

export type InlineToken =
    | { readonly alt: string; readonly kind: InlineKind.Image }
    | {
          readonly children: readonly InlineToken[];
          readonly href: null | string;
          readonly kind: InlineKind.Link;
      }
    | {
          readonly children: readonly InlineToken[];
          readonly kind:
              InlineKind.Emphasis | InlineKind.Strike | InlineKind.Strong;
      }
    | { readonly kind: InlineKind.Break }
    | { readonly kind: InlineKind.Code; readonly text: string }
    | { readonly kind: InlineKind.Text; readonly text: string };

interface Bracketed {
    readonly end: number;
    readonly label: string;
    readonly target: string;
}

interface InlineLine {
    readonly text: string;
    readonly tokens: readonly InlineToken[];
}

interface MarkRun {
    readonly canClose: boolean;
    readonly canOpen: boolean;
    count: number;
    readonly endsLine: boolean;
    readonly isEscaped: boolean;
    readonly length: number;
    readonly mark: string;
}

type Piece = InlineToken | MarkRun;

interface Scanned {
    readonly end: number;
    readonly pieces: readonly Piece[];
}

interface Trimmed {
    readonly tokens: InlineToken[];
    readonly trailing: readonly InlineToken[];
}

const ESCAPABLE = /[!"#$%&'()*+,./:;<=>?@[\\\]^_`{|}~-]/u;
const WORD = /[\p{L}\p{N}]/u;
const SPACE = /\s/u;
const SPACE_RUN = /\s+/gu;
const LINK_TARGET = /^(?:<([^<>]*)>|(\S*))(?:\s+(?:"[^"]*"|'[^']*'))?$/u;
const SAFE_LINK = /^(?:https?:\/\/|mailto:)\S+$/iu;
const AUTOLINK = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/iu;
const ESCAPED_STARS = /(?:\\\*)+\**/uy;
const MARKS = /\*+|_+|~{2}/uy;
const WEB_ADDRESS = /^https?:\/\//iu;
const REST_OF_LINE = /[\t ]*(?:\n|$)/uy;
const SPECIAL = /[\n!*<[\\_`~]/u;
const STAR = '*';
const PAIR = 2;

export function inlineLines(source: string): InlineLine[] {
    const lines: InlineToken[][] = [[]];
    for (const token of inlineTokens(source)) {
        if (token.kind === InlineKind.Break) lines.push([]);
        else lines.at(-1)?.push(token);
    }
    return lines.map((tokens) => ({ text: visibleText(tokens), tokens }));
}

export function inlineText(source: string): string {
    return oneLine(visibleText(inlineTokens(source)));
}

export function inlineTokens(source: string): InlineToken[] {
    return withoutLastBreak(allTokens(source)).tokens;
}

export function pictureName(alt: string): null | string {
    return alt === '' || WEB_ADDRESS.test(alt) ? null : alt;
}

function allTokens(source: string): InlineToken[] {
    const pieces: Piece[] = [];
    let index = 0;
    while (index < source.length) {
        const { end, pieces: found } = piecesAt(source, index);
        for (const piece of found) {
            pieces.push(piece);
            if (isMarkRun(piece) && piece.canClose) closeRuns(pieces, piece);
        }
        index = end;
    }
    return joined(pieces);
}

function autolinkAt(source: string, index: number): null | Scanned {
    const url = AUTOLINK.exec(source.slice(index))?.[1];
    return url === undefined
        ? null
        : {
              end: index + url.length + 2,
              pieces: [
                  {
                      children: [textToken(url)],
                      href: url,
                      kind: InlineKind.Link,
                  },
              ],
          };
}

function backslashAt(source: string, index: number): Scanned {
    const next = source.charAt(index + 1);
    if (next === '' || next === '\n') return lineBreakAt(source, index + 1);
    const stars = matchAt(ESCAPED_STARS, source, index);
    if (stars !== null) return escapedStarsAt(source, index, stars);
    return ESCAPABLE.test(next)
        ? { end: index + 2, pieces: [textToken(next)] }
        : { end: index + 1, pieces: [textToken('\\')] };
}

function bracketedAt(source: string, index: number): Bracketed | null {
    const labelEnd = closingBracket(source, index, '[', ']');
    if (labelEnd === -1 || source.charAt(labelEnd + 1) !== '(') return null;
    const targetEnd = closingBracket(source, labelEnd + 1, '(', ')');
    if (targetEnd === -1) return null;
    return {
        end: targetEnd + 1,
        label: source.slice(index + 1, labelEnd),
        target: source.slice(labelEnd + 2, targetEnd).trim(),
    };
}

function closeRuns(pieces: Piece[], closer: MarkRun): void {
    while (closer.count > 0) {
        const end = pieces.lastIndexOf(closer);
        const start = openerOf(pieces, end, closer);
        const opener = pieces[start];
        if (opener === undefined || !isMarkRun(opener)) return;
        const width = Math.min(PAIR, opener.count, closer.count);
        opener.count -= width;
        closer.count -= width;
        pieces.splice(start + 1, end - start - 1, {
            children: joined(pieces.slice(start + 1, end)),
            kind: wrapperOf(closer.mark, width),
        });
        if (opener.count === 0) pieces.splice(start, 1);
    }
    pieces.splice(pieces.lastIndexOf(closer), 1);
}

function closingBracket(
    source: string,
    index: number,
    open: string,
    close: string,
): number {
    let depth = 0;
    for (let cursor = index; cursor < source.length; cursor += 1) {
        const character = source.charAt(cursor);
        if (character === '\\') {
            cursor += 1;
        } else if (character === '\n' && open === '(') {
            return -1;
        } else if (character === open) {
            depth += 1;
        } else if (character === close) {
            depth -= 1;
            if (depth === 0) return cursor;
        }
    }
    return -1;
}

function codeAt(source: string, index: number): null | Scanned {
    let run = 0;
    while (source.charAt(index + run) === '`') run += 1;
    const fence = '`'.repeat(run);
    const close = source.indexOf(fence, index + run);
    if (close === -1) return null;
    const inner = source.slice(index + run, close);
    const text =
        inner.length > 2 && inner.startsWith(' ') && inner.endsWith(' ')
            ? inner.slice(1, -1)
            : inner;
    return { end: close + run, pieces: [{ kind: InlineKind.Code, text }] };
}

function escapedStarsAt(source: string, index: number, stars: string): Scanned {
    const end = index + stars.length;
    const count = stars.replaceAll('\\', '').length;
    const isEndsLine = matchAt(REST_OF_LINE, source, end) !== null;
    const run = markRun(source, index, end, {
        count,
        endsLine: isEndsLine,
        isEscaped: true,
        mark: STAR,
    });
    if (!isEndsLine) return { end, pieces: [run] };
    const line = lineBreakAt(source, source.indexOf('\n', end));
    return { end: line.end, pieces: [run, ...line.pieces] };
}

function imageAt(source: string, index: number): null | Scanned {
    const image = bracketedAt(source, index + 1);
    if (image === null) return null;
    const { tokens, trailing } = withoutLastBreak(allTokens(image.label));
    return {
        end: image.end,
        pieces: [
            { alt: oneLine(visibleText(tokens)), kind: InlineKind.Image },
            ...trailing,
        ],
    };
}

function isMarkRun(piece: Piece): piece is MarkRun {
    return 'mark' in piece;
}

function isPair(opener: MarkRun, closer: MarkRun): boolean {
    if (!opener.canOpen || opener.mark !== closer.mark) return false;
    if (opener.isEscaped) return closer.isEscaped && closer.length > 1;
    return !closer.isEscaped || closer.endsLine;
}

function joined(pieces: readonly Piece[]): InlineToken[] {
    const tokens: InlineToken[] = [];
    for (const piece of pieces) {
        const token = isMarkRun(piece) ? textToken(leftOver(piece)) : piece;
        const last = tokens.at(-1);
        if (token.kind !== InlineKind.Text) {
            tokens.push(token);
        } else if (last?.kind === InlineKind.Text) {
            tokens[tokens.length - 1] = textToken(last.text + token.text);
        } else if (token.text !== '') {
            tokens.push(token);
        }
    }
    return tokens;
}

function leftOver({ count, length, mark }: MarkRun): string {
    if (mark === STAR) return length === 1 ? STAR.repeat(count) : '';
    return mark.repeat(count);
}

function lineBreakAt(source: string, newline: number): Scanned {
    return newline === -1
        ? { end: source.length, pieces: [] }
        : { end: newline + 1, pieces: [{ kind: InlineKind.Break }] };
}

function linkAt(source: string, index: number): null | Scanned {
    const bracketed = bracketedAt(source, index);
    if (bracketed === null) return null;
    const { end, label, target } = bracketed;
    const found = LINK_TARGET.exec(target);
    if (found === null) return null;
    const address = found[1] ?? found[2] ?? '';
    const href = SAFE_LINK.test(address) ? address : null;
    const { tokens, trailing } = withoutLastBreak(allTokens(label));
    return {
        end,
        pieces:
            tokens.length === 0
                ? trailing
                : [
                      { children: tokens, href, kind: InlineKind.Link },
                      ...trailing,
                  ],
    };
}

function markRun(
    source: string,
    start: number,
    end: number,
    run: Pick<MarkRun, 'count' | 'endsLine' | 'isEscaped' | 'mark'>,
): MarkRun {
    const before = source.charAt(start - 1);
    const after = source.charAt(end);
    const isOpen = after !== '' && !SPACE.test(after);
    const isClosed = before !== '' && !SPACE.test(before);
    const isWordMark = run.mark === '_';
    return {
        ...run,
        canClose: isWordMark
            ? isClosed && !WORD.test(after)
            : isClosed || (run.count >= PAIR && !isOpen),
        canOpen: isOpen && !(isWordMark && WORD.test(before)),
        length: run.count,
    };
}

function matchAt(
    expression: RegExp,
    source: string,
    index: number,
): null | string {
    expression.lastIndex = index;
    return expression.exec(source)?.[0] ?? null;
}

function oneLine(text: string): string {
    return text.replaceAll(SPACE_RUN, ' ').trim();
}

function openerOf(
    pieces: readonly Piece[],
    end: number,
    closer: MarkRun,
): number {
    const isFitting = (piece: Piece): piece is MarkRun =>
        isMarkRun(piece) && isPair(piece, closer);
    const before = pieces.slice(0, Math.max(0, end));
    const sameWidth = before.findLastIndex(
        (piece) => isFitting(piece) && piece.count === closer.count,
    );
    return sameWidth === -1 ? before.findLastIndex(isFitting) : sameWidth;
}

function piecesAt(source: string, index: number): Scanned {
    const character = source.charAt(index);
    const special = specialAt(source, index, character);
    if (special !== null) return special;
    const next = source.slice(index + 1).search(SPECIAL);
    const end = next === -1 ? source.length : index + 1 + next;
    return { end, pieces: [textToken(source.slice(index, end))] };
}

function specialAt(
    source: string,
    index: number,
    character: string,
): null | Scanned {
    switch (character) {
        case '\n': {
            return { end: index + 1, pieces: [textToken('\n')] };
        }
        case '!': {
            return source.charAt(index + 1) === '['
                ? imageAt(source, index)
                : null;
        }
        case '<': {
            return autolinkAt(source, index);
        }
        case '[': {
            return linkAt(source, index);
        }
        case '\\': {
            return backslashAt(source, index);
        }
        case '`': {
            return codeAt(source, index);
        }
        default: {
            const marks = matchAt(MARKS, source, index);
            if (marks === null) return null;
            const end = index + marks.length;
            const run = markRun(source, index, end, {
                count: marks.length,
                endsLine: false,
                isEscaped: false,
                mark: marks.charAt(0),
            });
            return { end, pieces: [run] };
        }
    }
}

function textToken(text: string): {
    readonly kind: InlineKind.Text;
    readonly text: string;
} {
    return { kind: InlineKind.Text, text };
}

function visibleText(tokens: readonly InlineToken[]): string {
    return tokens
        .map((token) => {
            switch (token.kind) {
                case InlineKind.Break: {
                    return ' ';
                }
                case InlineKind.Code:
                case InlineKind.Text: {
                    return token.text;
                }
                case InlineKind.Emphasis:
                case InlineKind.Link:
                case InlineKind.Strike:
                case InlineKind.Strong: {
                    return visibleText(token.children);
                }
                case InlineKind.Image: {
                    return token.alt;
                }
            }
        })
        .join('');
}

function withoutLastBreak(tokens: InlineToken[]): Trimmed {
    const end =
        tokens.findLastIndex(
            (token) =>
                token.kind !== InlineKind.Break &&
                (token.kind !== InlineKind.Text || token.text.trim() !== ''),
        ) + 1;
    const trailing = tokens.slice(end);
    return trailing.some(({ kind }) => kind === InlineKind.Break)
        ? { tokens: tokens.slice(0, end), trailing }
        : { tokens, trailing: [] };
}

function wrapperOf(
    mark: string,
    width: number,
): InlineKind.Emphasis | InlineKind.Strike | InlineKind.Strong {
    if (mark === '~') return InlineKind.Strike;
    return width === PAIR ? InlineKind.Strong : InlineKind.Emphasis;
}
