import { textDirection } from '~/lib/book/textDirection';
import { DIRECTION_MARKS } from '~/lib/i18n/bidi';
import { TextDirection } from '~/lib/i18n/Locale';

export interface TextPart {
    readonly isPersian: boolean;
    readonly text: string;
}

export function textParts(text: string): TextPart[] {
    return text
        .split(DIRECTION_MARKS)
        .filter((part) => part !== '')
        .map((part) => ({
            isPersian: textDirection(part) === TextDirection.RightToLeft,
            text: part,
        }));
}
