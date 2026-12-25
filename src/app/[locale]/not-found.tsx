import { getTranslations } from 'next-intl/server';
import { connection } from 'next/server';

import { PublicProblem } from '~/components/front/PublicProblem';
import { readFrontPlan } from '~/server/front/readFrontPlan';

export { missingMetadata as generateMetadata } from '~/app/[locale]/missingMetadata';

export default async function MissingPage() {
    await connection();
    const [t, plan] = await Promise.all([
        getTranslations('common.problem'),
        readFrontPlan(),
    ]);
    return (
        <PublicProblem
            hasPlan={plan !== null}
            hint={t('missingHint')}
            title={t('missingTitle')}
        />
    );
}
