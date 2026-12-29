import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { LogoDrawing } from '~/components/brand/Logo';
import { EmailLink } from '~/components/contact/EmailLink';
import { MARKS } from '~/components/front/marks';
import { PublicHeading, PublicLead } from '~/components/front/PublicHeading';
import { PublicPage } from '~/components/front/PublicPage';
import { PRIVACY_PATH } from '~/lib/site/contact';
import { pageAlternates } from '~/server/front/pageAlternates';
import { hasRequestedPlan } from '~/server/front/requestedPlan';

const CONTENT_ID = 'privacy';
const PARTS = [
    'contact',
    ...(process.env.NEXT_PUBLIC_SENTRY_DSN ? (['faults'] as const) : []),
    'browser',
    'cloudflare',
    'members',
    'place',
    'rights',
] as const;

export const ensureStatic = 'prefetch';

export default async function PrivacyPage() {
    const t = await getTranslations('privacy');
    return (
        <PublicPage
            aside={<LogoDrawing className="mx-auto my-10 w-full max-w-96" />}
            asideClassName="hidden lg:block"
            contentId={CONTENT_ID}
            hasPlan={hasRequestedPlan()}
        >
            <PublicHeading>{t.rich('heading', MARKS)}</PublicHeading>
            <PublicLead>{t('lead')}</PublicLead>
            <div className="mt-10 grid max-w-140 gap-8">
                {PARTS.map((part) => (
                    <section className="grid gap-2" key={part}>
                        <h2 className="text-xl font-semibold">
                            {t(`${part}.heading`)}
                        </h2>
                        <p className="leading-relaxed text-pretty text-muted-foreground">
                            {t.rich(`${part}.text`, { address })}
                        </p>
                    </section>
                ))}
            </div>
        </PublicPage>
    );
}

export async function generateMetadata(): Promise<Metadata> {
    const [t, alternates] = await Promise.all([
        getTranslations('privacy'),
        pageAlternates(PRIVACY_PATH),
    ]);
    return {
        alternates,
        description: t('description'),
        title: t('title'),
    };
}

function address() {
    return (
        <EmailLink className="font-medium text-foreground underline underline-offset-4" />
    );
}
