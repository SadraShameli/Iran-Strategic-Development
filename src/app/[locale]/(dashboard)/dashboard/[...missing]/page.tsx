import { notFound } from 'next/navigation';

import { requireMember } from '~/server/access/requireMember';

export { missingMetadata as generateMetadata } from '~/app/[locale]/missingMetadata';

export const instant = false;

export default async function UnknownOverviewAddress(): Promise<never> {
    await requireMember();
    notFound();
}
