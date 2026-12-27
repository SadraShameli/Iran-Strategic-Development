interface Loss {
    isPlanned: boolean;
    readonly scripts: HTMLScriptElement[];
    times: number;
}

export interface PressSettings {
    readonly missingPartId: string;
    readonly readyEvent: string;
}

export function keepPresses({
    missingPartId,
    readyEvent,
}: PressSettings): void {
    const SUBMIT = 'form[method="post" i] [type="submit"]';
    const SCRIPTED = `button:not([type="submit"]), ${SUBMIT}, [role="button"], [role="checkbox"], [role="option"], [role="radio"], [role="switch"], [role="tab"]`;
    const FOLLOWERS = 'a[href], [type="submit"]';
    const OPENERS = '[aria-haspopup], [role="combobox"]';
    const COUNTING = '[data-slot="button-group"] button';
    const WRITTEN =
        'input:not([type="checkbox"], [type="radio"], [type="range"]), textarea, [contenteditable="true"]';
    const SITE_SCRIPTS = '/_next/';
    const STYLES = `link[rel="stylesheet"][href*="${SITE_SCRIPTS}"]`;
    const WAITING = '[aria-busy="true"]';
    const HARMLESS = 'pointercancel';
    const ASK_AGAIN_MS = 100;
    const LONGEST_WAIT_MS = 20_000;
    const PAUSES_MS = [1000, 2000, 4000];

    let kept: Element[] = [];
    let isReady = false;
    let isMissing = false;
    let isScriptLost = false;
    let endsAt = 0;
    let nextTry: ReturnType<typeof setTimeout> | undefined;
    let unheard: Element | null = null;
    const losses = new Map<string, Loss>();
    const lostStyles = new Set<HTMLLinkElement>();
    const timesUnstyled = new Map<string, number>();

    const missingPart = () =>
        document.querySelector<HTMLElement>(`#${missingPartId}`);

    const explain = () => {
        const message = missingPart();
        if (message) message.hidden = false;
    };

    const controlOf = (target: Element) =>
        target.closest(SCRIPTED) ??
        (kept.length > 0 ? target.closest(FOLLOWERS) : null);

    const takeKept = () => {
        const taken = kept;
        kept = [];
        return taken;
    };

    const isAnswering = (control: Element) => {
        let hasArrived = false;
        const arrive = () => {
            hasArrived = true;
        };
        control.addEventListener(HARMLESS, arrive, { capture: true });
        control.dispatchEvent(new PointerEvent(HARMLESS, { pointerId: -1 }));
        control.removeEventListener(HARMLESS, arrive, { capture: true });
        return hasArrived;
    };

    const isWriting = () => document.activeElement?.matches(WRITTEN) ?? false;

    const isOpener = (control: Element) => {
        if (control.matches(OPENERS)) return true;
        const screen = control.getAttribute('data-opens');
        return screen !== null && matchMedia(screen).matches;
    };

    const press = (control: Element) => {
        if (!(control instanceof HTMLElement) || !control.isConnected) return;
        if (isWriting() && !control.matches(SUBMIT)) return;
        if (isOpener(control)) {
            control.scrollIntoView({ behavior: 'instant', block: 'nearest' });
        }
        const { height, left, top, width } = control.getBoundingClientRect();
        const init = {
            bubbles: true,
            button: 0,
            cancelable: true,
            clientX: left + width / 2,
            clientY: top + height / 2,
        };
        const pointer = { ...init, isPrimary: true, pointerType: 'mouse' };
        control.dispatchEvent(new PointerEvent('pointerdown', pointer));
        control.dispatchEvent(new MouseEvent('mousedown', init));
        control.dispatchEvent(new PointerEvent('pointerup', pointer));
        control.dispatchEvent(new MouseEvent('mouseup', init));
        control.click();
    };

    const pressInTurn = ([control, ...rest]: readonly Element[]) => {
        if (!control) return;
        press(control);
        setTimeout(pressInTurn, 0, rest);
    };

    const answerKept = () => {
        clearTimeout(nextTry);
        const isWaiting = kept.some(
            (control) => control.isConnected && !isAnswering(control),
        );
        if (isWaiting && performance.now() < endsAt) {
            nextTry = setTimeout(answerKept, ASK_AGAIN_MS);
            return;
        }
        const waiting = takeKept();
        if (isWaiting) {
            explain();
            return;
        }
        const opener = waiting.findLast((control) => isOpener(control));
        pressInTurn(
            waiting.filter(
                (control) => control === opener || !isOpener(control),
            ),
        );
    };

    const isListening = (control: Element) =>
        isReady && (performance.now() > endsAt || isAnswering(control));

    const noteUnheard = ({ isTrusted, target }: PointerEvent) => {
        if (!isTrusted || !(target instanceof Element)) return;
        const control = controlOf(target);
        unheard = control && !isListening(control) ? control : null;
    };

    const keep = (event: MouseEvent) => {
        const { target } = event;
        if (
            !event.isTrusted ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            !(target instanceof Element) ||
            missingPart()?.contains(target)
        ) {
            return;
        }
        const control = controlOf(target);
        if (!control) return;
        const wasHeard = control !== unheard;
        unheard = null;
        if (wasHeard && isListening(control)) {
            if (isOpener(control)) {
                kept = kept.filter((earlier) => !isOpener(earlier));
            }
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        if (isMissing) {
            explain();
            return;
        }
        if (!control.matches(COUNTING)) {
            kept = kept.filter((earlier) => earlier !== control);
        }
        kept.push(control);
        if (isReady) answerKept();
    };

    const hasWritten = () =>
        [
            ...document.querySelectorAll<
                HTMLInputElement | HTMLTextAreaElement
            >('input, textarea'),
        ].some(({ defaultValue, value }) => value !== defaultValue);

    const answerMissingPart = ({ target }: MouseEvent) => {
        const message = missingPart();
        if (!(target instanceof Element) || !message?.contains(target)) return;
        if (target.closest('[data-close]')) message.hidden = true;
        if (!target.closest('[data-reload]')) return;
        if (hasWritten()) {
            addEventListener(
                'beforeunload',
                (event) => {
                    event.preventDefault();
                },
                { once: true },
            );
        }
        location.reload();
    };

    const fail = () => {
        if (isReady || isMissing) return;
        isMissing = true;
        const lost = takeKept();
        const followed = lost.filter((control) => !control.matches(SCRIPTED));
        if (lost.length > followed.length) explain();
        const last = followed.at(-1);
        if (last instanceof HTMLElement && last.isConnected) last.click();
    };

    const explainShape = () => {
        if (isScriptLost && document.querySelector(WAITING)) explain();
    };

    const fetchAgain = (src: string) => {
        const isThere = [...document.scripts].some(
            (script) => script.getAttribute('src') === src,
        );
        if (isThere) return;
        const script = document.createElement('script');
        script.async = true;
        script.src = src;
        document.head.append(script);
    };

    const addressOf = (script: HTMLScriptElement) =>
        script.getAttribute('src') ?? script.src;

    const willComeAgain = (script: HTMLScriptElement) => {
        const src = addressOf(script);
        const loss = losses.get(src) ?? {
            isPlanned: false,
            scripts: [],
            times: 0,
        };
        losses.set(src, loss);
        script.remove();
        loss.scripts.push(script);
        if (loss.isPlanned) return true;
        const pause = PAUSES_MS[loss.times];
        if (pause !== undefined) {
            loss.isPlanned = true;
            loss.times += 1;
            setTimeout(() => {
                loss.isPlanned = false;
                fetchAgain(src);
            }, pause);
            return true;
        }
        loss.scripts.pop();
        for (const hidden of loss.scripts.splice(0)) {
            hidden.dispatchEvent(new Event('error'));
        }
        if (!isReady) {
            isScriptLost = true;
            fail();
            explainShape();
        }
        return false;
    };

    const early = [
        ...document.querySelectorAll<HTMLScriptElement>(
            `script[src*="${SITE_SCRIPTS}"]:not([nomodule])`,
        ),
    ];
    const earlyAddresses = new Set(early.map((script) => addressOf(script)));

    const entriesOf = ({ src }: HTMLScriptElement) =>
        performance.getEntriesByName(src, 'resource');

    const isFailure = (entry: PerformanceEntry) =>
        'responseStatus' in entry &&
        (entry.responseStatus === 0 || Number(entry.responseStatus) >= 400);

    const hasNothingArrived = (script: HTMLScriptElement) =>
        entriesOf(script).every((entry) => isFailure(entry));

    const hasFailed = (script: HTMLScriptElement) =>
        entriesOf(script).length > 0 && hasNothingArrived(script);

    const lookBack = (isLost: (script: HTMLScriptElement) => boolean) => {
        for (const script of early) {
            if (script.isConnected && isLost(script)) willComeAgain(script);
        }
    };

    const fetchStyleAgain = (link: HTMLLinkElement) => {
        const times = timesUnstyled.get(link.href) ?? 0;
        const pause = PAUSES_MS[times];
        if (pause === undefined || lostStyles.has(link)) return;
        lostStyles.add(link);
        timesUnstyled.set(link.href, times + 1);
        setTimeout(() => {
            link.replaceWith(link.cloneNode());
        }, pause);
    };

    const hasRules = ({ sheet }: HTMLLinkElement) => {
        try {
            return sheet !== null && sheet.cssRules.length > 0;
        } catch {
            return false;
        }
    };

    const lookBackAtStyles = () => {
        for (const link of document.querySelectorAll<HTMLLinkElement>(STYLES)) {
            if (!hasRules(link)) fetchStyleAgain(link);
        }
    };

    const answerLoss = (event: ErrorEvent) => {
        const { target } = event;
        if (target instanceof HTMLLinkElement && target.matches(STYLES)) {
            fetchStyleAgain(target);
        }
        if (
            target instanceof HTMLScriptElement &&
            target.src.includes(SITE_SCRIPTS) &&
            (!isReady || earlyAddresses.has(addressOf(target))) &&
            willComeAgain(target)
        ) {
            event.stopImmediatePropagation();
        }
    };

    const start = () => {
        isReady = true;
        isMissing = false;
        endsAt = performance.now() + LONGEST_WAIT_MS;
        const message = missingPart();
        if (message) message.hidden = true;
        answerKept();
    };

    document.addEventListener(readyEvent, start);
    document.addEventListener(readyEvent, explainShape);
    addEventListener('pointerdown', noteUnheard, { capture: true });
    addEventListener('click', keep, { capture: true });
    addEventListener('click', answerMissingPart);
    addEventListener('error', answerLoss, { capture: true });
    addEventListener('DOMContentLoaded', explainShape);
    addEventListener('load', () => {
        lookBack(hasNothingArrived);
        lookBackAtStyles();
    });
    lookBack(hasFailed);
    setTimeout(fail, LONGEST_WAIT_MS);
}
