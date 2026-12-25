import { isolated } from '~/lib/i18n/bidi';

export function tabTitle(name: null | string, page: string): string {
    return name ? `${isolated(name)} · ${page}` : page;
}

export function withSiteName(title: string, site: string): string {
    return `${title} · ${site}`;
}
