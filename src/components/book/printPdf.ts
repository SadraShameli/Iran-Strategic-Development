const PRINT_FRAME = 'pdf-print';

export function printPdf(href: string, title: string): void {
    document
        .querySelector(`iframe[data-slot="${CSS.escape(PRINT_FRAME)}"]`)
        ?.remove();
    const frame = document.createElement('iframe');
    frame.dataset.slot = PRINT_FRAME;
    frame.title = title;
    frame.className =
        'pointer-events-none fixed end-0 bottom-0 size-px opacity-0';
    frame.addEventListener(
        'load',
        () => {
            frame.contentWindow?.focus();
            frame.contentWindow?.print();
        },
        { once: true },
    );
    frame.src = href;
    document.body.append(frame);
}
