import type { MessageKey } from '~/lib/i18n/Translator';

import { MatchMode } from '~/lib/book/search/PersianPattern';

interface MatchModeOption {
    readonly label: MessageKey<'search'>;
    readonly value: MatchMode;
}

export const MATCH_MODE_OPTIONS: readonly MatchModeOption[] = [
    { label: 'modes.contains', value: MatchMode.Substring },
    { label: 'modes.wholeWord', value: MatchMode.WholeWord },
    { label: 'modes.exact', value: MatchMode.Exact },
];
