import { getTranslations } from 'next-intl/server';

import { ProblemPage } from '~/components/ProblemPage';
import { Button } from '~/components/ui/button';
import { Link } from '~/lib/i18n/navigation';

export default async function MissingPage() {
    const t = await getTranslations('common.problem');
    return (
        <ProblemPage
            action={
                <Button asChild>
                    <Link href="/">{t('home')}</Link>
                </Button>
            }
            hint={t('missingHint')}
            title={t('missingTitle')}
        />
    );
}
