import { vi } from 'vitest';

vi.mock('~/lib/i18n/navigation', async () => {
    const { default: Link } = await import('next/link');
    const navigation = await import('next/navigation');
    return {
        Link,
        usePathname: () => navigation.usePathname(),
        useRouter: () => navigation.useRouter(),
    };
});
