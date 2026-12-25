import { TextDirection } from '~/lib/i18n/Locale';

const WEB_ADDRESS = /(?:https?:\/\/|www\.)[^\s\])]+/giu;
const LETTER = /\p{L}/u;
const RIGHT_TO_LEFT_WORD =
    /[\p{Script=Arabic}&&\p{L}][\p{Script=Arabic}\p{M}\u{200C}]*/gv;
const LEFT_TO_RIGHT_WORD =
    /[\p{L}--\p{Script=Arabic}][\p{L}\p{M}\p{N}_'’\-]*/gv;
const SHARE_AFTER_RIGHT_TO_LEFT_START = 0.05;
const SHARE_AFTER_LEFT_TO_RIGHT_START = 0.15;

export function textDirection(text: string): null | TextDirection {
    const words = text.replaceAll(WEB_ADDRESS, ' ');
    const rightToLeft = words.match(RIGHT_TO_LEFT_WORD);
    const leftToRight = words.match(LEFT_TO_RIGHT_WORD);
    if (leftToRight === null) {
        return rightToLeft === null ? null : TextDirection.RightToLeft;
    }
    if (rightToLeft === null) return TextDirection.LeftToRight;
    const share =
        rightToLeft.length / (rightToLeft.length + leftToRight.length);
    const isStartsRightToLeft = rightToLeft[0].startsWith(
        LETTER.exec(words)?.[0] ?? '',
    );
    return share >=
        (isStartsRightToLeft
            ? SHARE_AFTER_RIGHT_TO_LEFT_START
            : SHARE_AFTER_LEFT_TO_RIGHT_START)
        ? TextDirection.RightToLeft
        : TextDirection.LeftToRight;
}
