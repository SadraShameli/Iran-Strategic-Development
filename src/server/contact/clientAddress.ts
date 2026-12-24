import 'server-only';
import { getIP } from 'better-auth/api';

import { CLIENT_ADDRESS } from '~/server/clientAddressSource';

export function clientAddress(headers: Headers): null | string {
    return getIP(headers, { advanced: { ipAddress: CLIENT_ADDRESS } });
}
