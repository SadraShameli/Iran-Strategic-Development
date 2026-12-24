import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { connection } from 'next/server';

import { LogoDrawing } from '~/components/brand/Logo';
import { ContactForm } from '~/components/contact/ContactForm';
import { DirectWays } from '~/components/contact/DirectWays';
import { FrontFooter } from '~/components/front/FrontFooter';
import { FrontHeader } from '~/components/front/FrontHeader';
import { MARKS } from '~/components/front/marks';
import { CONTACT_PATH } from '~/lib/site/contact';
import { pageAlternates } from '~/server/front/pageAlternates';
import { readFrontPlan } from '~/server/front/readFrontPlan';

const CONTENT_ID = 'contact';

export default async function ContactPage() {
    await connection();
    const [t, plan] = await Promise.all([
        getTranslations('contact'),
        readFrontPlan(),
    ]);
    return (
        <div className="grid min-h-svh grid-rows-[1fr_auto]">
            <FrontHeader
                contentId={CONTENT_ID}
                hasPlan={plan !== null}
                isContactPage
            />
            <main
                className="grid pt-16 outline-none lg:grid-cols-2"
                id={CONTENT_ID}
                tabIndex={-1}
            >
                <div className="front-gutter py-12 lg:self-center lg:py-16">
                    <h1 className="text-4xl/snug font-medium text-balance text-muted-foreground lg:text-6xl/snug">
                        {t.rich('heading', MARKS)}
                    </h1>
                    <p className="mt-4 mb-9 max-w-140 text-lg/loose text-pretty text-muted-foreground">
                        {t('lead')}
                    </p>
                    <ContactForm />
                </div>
                <div className="front-gutter flex flex-col gap-10 border-t py-12 lg:border-s lg:border-t-0 lg:py-16">
                    <LogoDrawing className="m-auto w-full max-w-52 lg:max-w-96" />
                    <DirectWays />
                </div>
            </main>
            <FrontFooter />
        </div>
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
