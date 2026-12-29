import 'server-only';
import { BlockList, isIPv6 } from 'node:net';

import { getIP } from 'better-auth/api';

import {
    CLIENT_ADDRESS,
    CLOUDFLARE_NETWORKS,
    OWN_NETWORKS,
    VISITOR_HEADER,
} from '~/server/clientAddressSource';

const FORWARDED = 'x-forwarded-for';
const WHOLE_ADDRESS_BITS = 128;

const ownProxies = networksOf(OWN_NETWORKS);
const cloudflare = networksOf(CLOUDFLARE_NETWORKS);

export function clientAddress(
    headers: Headers,
    ipv6Subnet?: number,
): null | string {
    return getIP(new Headers({ [VISITOR_HEADER]: forwardedVisitor(headers) }), {
        advanced: {
            ipAddress: {
                ...CLIENT_ADDRESS,
                ...(ipv6Subnet !== undefined && { ipv6Subnet }),
            },
        },
    });
}

export function fullClientAddress(headers: Headers): null | string {
    return headers.has(FORWARDED)
        ? clientAddress(headers, WHOLE_ADDRESS_BITS)
        : null;
}

function forwardedVisitor(headers: Headers): string {
    const chain = (headers.get(FORWARDED) ?? '')
        .split(',')
        .map((address) => address.trim());
    const peer = chain.findLastIndex((address) => !isIn(ownProxies, address));
    const address = chain[peer] ?? '';
    return isIn(cloudflare, address) ? (chain[peer - 1] ?? '') : address;
}

function isIn(networks: BlockList, address: string): boolean {
    return networks.check(address, isIPv6(address) ? 'ipv6' : 'ipv4');
}

function networksOf(ranges: readonly string[]): BlockList {
    const networks = new BlockList();
    for (const range of ranges) {
        const [network = '', bits] = range.split('/', 2);
        networks.addSubnet(
            network,
            Number(bits),
            isIPv6(network) ? 'ipv6' : 'ipv4',
        );
    }
    return networks;
}
