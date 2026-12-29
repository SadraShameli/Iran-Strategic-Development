import { takeReports } from '~/lib/observability/tunnel';
import { memberOf } from '~/server/access/member';
import { fullClientAddress } from '~/server/contact/clientAddress';

export const POST = takeReports({
    addressOf: fullClientAddress,
    visitorOf: async (headers) => (await memberOf(headers))?.id ?? null,
});
