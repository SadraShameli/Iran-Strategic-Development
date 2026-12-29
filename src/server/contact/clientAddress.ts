import 'server-only';
import { getIP } from 'better-auth/api';

import { CLIENT_ADDRESS } from '~/server/clientAddressSource';

const WHOLE_ADDRESS_BITS = 128;

export function clientAddress(
    headers: Headers,
    ipv6Subnet?: number,
): null | string {
    return getIP(headers, {
        advanced: { ipAddress: { ...CLIENT_ADDRESS, ipv6Subnet } },
    });
}

export function fullClientAddress(headers: Headers): null | string {
    return headers.has('x-forwarded-for')
        ? clientAddress(headers, WHOLE_ADDRESS_BITS)
        : null;
}
