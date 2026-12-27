import { takeReports } from '~/lib/observability/tunnel';
import { memberOf } from '~/server/access/member';

export const POST = takeReports({
    visitorOf: async (headers) => (await memberOf(headers))?.id ?? null,
});
