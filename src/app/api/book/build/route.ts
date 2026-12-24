import {
    crossSiteRefusal,
    failure,
    json,
} from '~/app/api/book/_editing/requests';
import { memberOnly } from '~/app/api/memberOnly';
import { requestBuild } from '~/server/book/bookBuilds';

export const dynamic = 'force-dynamic';

export const POST = memberOnly(handlePost);

async function handlePost(request: Request): Promise<Response> {
    const refused = crossSiteRefusal(request);
    if (refused) return refused;
    try {
        return json({ build: await requestBuild() });
    } catch (error) {
        return failure(error);
    }
}
