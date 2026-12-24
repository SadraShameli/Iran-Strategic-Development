import { plainText } from '~/lib/book/markdown';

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

interface Delimited {
    readonly end: number;
    readonly inner: string;
}

type WrapperKind = InlineKind.Emphasis | InlineKind.Strike | InlineKind.Strong;

const ESCAPABLE = /[!"#$%&'()*+,./:;<=>?@[\\\]^_`{|}~-]/u;
const WORD = /[\p{L}\p{N}]/u;
const SPACE = /\s/u;
const SAFE_LINK = /^(?:https?:\/\/|mailto:)\S+$/iu;
const AUTOLINK = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/iu;
const DELIMITERS: readonly (readonly [string, WrapperKind])[] = [
    ['**', InlineKind.Strong],
    ['__', InlineKind.Strong],
    ['~~', InlineKind.Strike],
    ['*', InlineKind.Emphasis],
    ['_', InlineKind.Emphasis],
];

export function inlineTokens(source: string): InlineToken[] {
    const tokens: InlineToken[] = [];
    let text = '';
    const flush = (): void => {
        if (text !== '') tokens.push({ kind: InlineKind.Text, text });
        text = '';
    };
    let index = 0;
    while (index < source.length) {
        const character = source.charAt(index);
        const next = source.charAt(index + 1);
        if (character === '\\' && next === '\n') {
            flush();
            tokens.push({ kind: InlineKind.Break });
            index += 2;
        } else if (character === '\\' && ESCAPABLE.test(next)) {
            text += next;
            index += 2;
        } else if (character === '\n') {
            text += ' ';
            index += 1;
        } else {
            const special = specialAt(source, index);
            if (special === null) {
                text += character;
                index += 1;
            } else {
                flush();
                tokens.push(special.token);
                index = special.end;
            }
        }
    }
    flush();
    return tokens;
}

function autolinkAt(
    source: string,
    index: number,
): null | { readonly end: number; readonly token: InlineToken } {
    const url = AUTOLINK.exec(source.slice(index))?.[1];
    return url === undefined
        ? null
        : {
              end: index + url.length + 2,
              token: {
                  children: [{ kind: InlineKind.Text, text: url }],
                  href: url,
                  kind: InlineKind.Link,
              },
          };
}

function bracketedAt(source: string, index: number): Bracketed | null {
    const labelEnd = closingBracket(source, index, '[', ']');
    if (labelEnd === -1 || source.charAt(labelEnd + 1) !== '(') return null;
    const targetEnd = closingBracket(source, labelEnd + 1, '(', ')');
    if (targetEnd === -1) return null;
    const target = source.slice(labelEnd + 2, targetEnd).trim();
    return {
        end: targetEnd + 1,
        label: source.slice(index + 1, labelEnd),
        target: target.split(SPACE)[0]?.replace(/^<(.*)>$/u, '$1') ?? '',
    };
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

function codeAt(
    source: string,
    index: number,
): null | { readonly end: number; readonly token: InlineToken } {
    let run = 0;
    while (source.charAt(index + run) === '`') run += 1;
    const fence = '`'.repeat(run);
    const close = source.indexOf(fence, index + run);
    if (close === -1) return null;
    const inner = source.slice(index + run, close);
    const code =
        inner.length > 2 && inner.startsWith(' ') && inner.endsWith(' ')
            ? inner.slice(1, -1)
            : inner;
    return { end: close + run, token: { kind: InlineKind.Code, text: code } };
}

function delimitedAt(
    source: string,
    index: number,
    delimiter: string,
): Delimited | null {
    const start = index + delimiter.length;
    if (SPACE.test(source.charAt(start)) || start >= source.length) return null;
    if (delimiter.startsWith('_') && WORD.test(source.charAt(index - 1))) {
        return null;
    }
    for (let cursor = start + 1; cursor < source.length; cursor += 1) {
        const character = source.charAt(cursor);
        if (character === '\\') {
            cursor += 1;
        } else if (character === '`') {
            const code = codeAt(source, cursor);
            if (code !== null) cursor = code.end - 1;
        } else if (isClosing(source, cursor, delimiter)) {
            return {
                end: cursor + delimiter.length,
                inner: source.slice(start, cursor),
            };
        }
    }
    return null;
}

function isClosing(source: string, index: number, delimiter: string): boolean {
    if (
        !source.startsWith(delimiter, index) ||
        SPACE.test(source.charAt(index - 1))
    ) {
        return false;
    }
    const marker = delimiter.charAt(0);
    const isDoubled =
        delimiter.length === 1 &&
        (source.charAt(index + 1) === marker ||
            source.charAt(index - 1) === marker);
    const isInsideWord =
        marker === '_' && WORD.test(source.charAt(index + delimiter.length));
    return !isDoubled && !isInsideWord;
}

function linkAt(
    source: string,
    index: number,
): null | { readonly end: number; readonly token: InlineToken } {
    const bracketed = bracketedAt(source, index);
    return bracketed === null
        ? null
        : {
              end: bracketed.end,
              token: {
                  children: inlineTokens(bracketed.label),
                  href: SAFE_LINK.test(bracketed.target)
                      ? bracketed.target
                      : null,
                  kind: InlineKind.Link,
              },
          };
}

function specialAt(
    source: string,
    index: number,
): null | { readonly end: number; readonly token: InlineToken } {
    const character = source.charAt(index);
    if (character === '`') return codeAt(source, index);
    if (character === '!' && source.charAt(index + 1) === '[') {
        const image = bracketedAt(source, index + 1);
        return image === null
            ? null
            : {
                  end: image.end,
                  token: {
                      alt: plainText(image.label),
                      kind: InlineKind.Image,
                  },
              };
    }
    if (character === '[') return linkAt(source, index);
    return character === '<'
        ? autolinkAt(source, index)
        : wrapperAt(source, index);
}

function wrapperAt(
    source: string,
    index: number,
): null | { readonly end: number; readonly token: InlineToken } {
    for (const [delimiter, kind] of DELIMITERS) {
        if (!source.startsWith(delimiter, index)) continue;
        const delimited = delimitedAt(source, index, delimiter);
        if (delimited !== null) {
            return {
                end: delimited.end,
                token: { children: inlineTokens(delimited.inner), kind },
            };
        }
        if (delimiter.length === 2) continue;
        return null;
    }
    return null;
}
