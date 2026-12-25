export function scrollRegion(label: string) {
    return { 'aria-label': label, role: 'region', tabIndex: 0 } as const;
}
