import { arrived, reach, RequestError } from '~/lib/request/requestFailure';

const PRINT_FRAME = 'pdf-print';

export async function printPdf(href: string, title: string): Promise<void> {
    const answer = await reach(href);
    if (!answer.ok) throw RequestError.answered(answer.status);
    await arrived(answer.arrayBuffer());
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
