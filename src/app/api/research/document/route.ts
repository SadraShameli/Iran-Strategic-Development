import { z } from 'zod';

import { memberOnly } from '~/app/api/memberOnly';
import {
    badRequest,
    json,
    notFound,
    notImported,
    researchLibrary,
    unexpected,
} from '~/app/api/research/library';
import { isResearchId } from '~/lib/book/research/researchDocument';

export const dynamic = 'force-dynamic';

const requestSchema = z.object({
    id: z.string().refine(isResearchId),
});

export const GET = memberOnly(handleGet);

async function handleGet(request: Request): Promise<Response> {
    const parsed = requestSchema.safeParse(
        Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!parsed.success) {
        return badRequest(
            'Expected id, a research document id such as countries/finland.',
        );
    }
    try {
        const document = await researchLibrary.document(
            parsed.data.id,
            request.signal,
        );
        if (document !== null) return json(document);
        return (await researchLibrary.isImported())
            ? notFound(`There is no research document ${parsed.data.id}.`)
            : notImported();
    } catch (error) {
        return unexpected(error);
    }
}
