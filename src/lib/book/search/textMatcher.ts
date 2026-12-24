import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';

export type TextMatcher = (text: string) => boolean;

export function textMatcher(query: string): null | TextMatcher {
    const expression = PersianPattern.compile(
        query.trim(),
        MatchMode.Substring,
    )?.toRegExp();
    if (expression === undefined) return null;
    return (text) => {
        expression.lastIndex = 0;
        return expression.test(text);
    };
}
