import {
    crossSiteRefusal,
    failure,
    json,
} from '~/app/api/book/_editing/requests';
import { memberOnlyAs } from '~/app/api/memberOnly';
import { requestBuild } from '~/server/book/bookBuilds';

export const POST = memberOnlyAs(handlePost);

async function handlePost(request: Request): Promise<Response> {
    const refused = crossSiteRefusal(request);
    if (refused) return refused;
    try {
        return json({ build: await requestBuild() });
    } catch (error) {
        return failure(error);
    }
}
