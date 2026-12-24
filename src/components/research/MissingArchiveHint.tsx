import { useTranslations } from 'next-intl';

export function MissingArchiveHint() {
    const t = useTranslations('research.archive');
    return t('missingHint');
}
