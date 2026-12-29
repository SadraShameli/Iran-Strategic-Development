import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { LogoDrawing } from '~/components/brand/Logo';
import { ContactForm } from '~/components/contact/ContactForm';
import { DirectWays } from '~/components/contact/DirectWays';
import { MARKS } from '~/components/front/marks';
import { PublicHeading } from '~/components/front/PublicHeading';
import { PublicPage } from '~/components/front/PublicPage';
import { CONTACT_PATH } from '~/lib/site/contact';
import { pageAlternates } from '~/server/front/pageAlternates';
import { hasRequestedPlan } from '~/server/front/requestedPlan';
import { requestedHumanCheckKey } from '~/server/humanCheck';

const CONTENT_ID = 'contact';

export const ensureStatic = 'prefetch';

export default async function ContactPage() {
    const t = await getTranslations('contact');
    return (
        <PublicPage
            aside={
                <>
                    <LogoDrawing className="mx-auto w-full max-w-52 lg:my-10 lg:max-w-96" />
                    <DirectWays />
                </>
            }
            asideClassName="flex flex-col gap-10 border-t lg:border-t-0"
            contentId={CONTENT_ID}
            hasPlan={hasRequestedPlan()}
        >
            <PublicHeading>{t.rich('heading', MARKS)}</PublicHeading>
            <ContactForm siteKey={requestedHumanCheckKey()} />
        </PublicPage>
    );
}

export async function generateMetadata(): Promise<Metadata> {
    const [t, alternates] = await Promise.all([
        getTranslations('contact'),
        pageAlternates(CONTACT_PATH),
    ]);
    return {
        alternates,
        description: t('description'),
        title: t('title'),
    };
}
