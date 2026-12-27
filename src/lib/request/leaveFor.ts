export function leaveFor(url: string): Promise<void> {
    return new Promise((resolve) => {
        const listening = new AbortController();
        const { signal } = listening;
        const stay = () => {
            listening.abort();
            resolve();
        };
        const onPageShow = ({ persisted }: PageTransitionEvent) => {
            if (persisted) stay();
        };
        const onBeforeUnload = ({ defaultPrevented }: BeforeUnloadEvent) => {
            if (defaultPrevented) stay();
        };
        globalThis.addEventListener('pageshow', onPageShow, { signal });
        globalThis.addEventListener('beforeunload', onBeforeUnload, { signal });
        if ('navigation' in globalThis) {
            globalThis.navigation.addEventListener('navigateerror', stay, {
                signal,
            });
        }
        globalThis.location.assign(url);
    });
}
