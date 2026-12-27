import { getTranslations } from 'next-intl/server';

import { PublicProblem } from '~/components/front/PublicProblem';

export { missingMetadata as generateMetadata } from '~/app/[locale]/missingMetadata';

export default async function MissingPage() {
    const t = await getTranslations('common.problem');
    return (
        <PublicProblem hint={t('missingHint')} title={t('missingTitle')} />
    );
}
