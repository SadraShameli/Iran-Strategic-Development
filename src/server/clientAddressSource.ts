const PRIVATE_NETWORKS = [
    '127.0.0.0/8',
    '10.0.0.0/8',
    '172.16.0.0/12',
    '192.168.0.0/16',
    '::1/128',
    'fc00::/7',
];

export const CLIENT_ADDRESS = {
    ipAddressHeaders: ['x-forwarded-for'],
    trustedProxies: PRIVATE_NETWORKS,
};
