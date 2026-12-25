import { memberOnly } from '~/app/api/memberOnly';
import {
    json,
    notImported,
    researchLibrary,
    unexpected,
} from '~/app/api/research/library';

export const dynamic = 'force-dynamic';

export const GET = memberOnly(handleGet);

async function handleGet(request: Request): Promise<Response> {
    try {
        const index = await researchLibrary.index(request.signal);
        return index === null ? notImported() : json(index);
    } catch (error) {
        return unexpected(error, request);
    }
}
