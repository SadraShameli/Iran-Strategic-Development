import type { ReactElement } from 'react';
import { render, toPlainText } from 'react-email';

const AS_WRITTEN = ['h1', 'h2', 'h3'].map((selector) => ({
    options: { uppercase: false },
    selector,
}));

export async function renderMail(
    content: ReactElement,
): Promise<{ readonly html: string; readonly text: string }> {
    const html = await render(content);
    return { html, text: toPlainText(html, { selectors: AS_WRITTEN }) };
}
