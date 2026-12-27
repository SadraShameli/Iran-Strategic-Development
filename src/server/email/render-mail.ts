import type { ReactElement } from 'react';
import { render, toPlainText } from 'react-email';

interface PlainTextRule {
    readonly format?: string;
    readonly options?: Readonly<Record<string, unknown>>;
    readonly selector: string;
}

const AS_WRITTEN: readonly PlainTextRule[] = ['h1', 'h2', 'h3'].map(
    (selector) => ({
        options: { uppercase: false },
        selector,
    }),
);

export async function renderMail(
    content: ReactElement,
    rules: readonly PlainTextRule[] = [],
): Promise<{ readonly html: string; readonly text: string }> {
    const html = await render(content);
    const text = toPlainText(html, {
        selectors: [...rules, ...AS_WRITTEN],
    });
    return { html, text };
}
