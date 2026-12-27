export function persianOutside(root: Element): string[] {
    const persian = /\p{Script=Arabic}/u;
    const isUnmarked = (element: Element) =>
        element.closest('[lang]')?.getAttribute('lang') !== 'fa' &&
        element.closest(
            'script, style, template, noscript, select[aria-hidden]',
        ) === null;
    const elements = [root, ...root.querySelectorAll('*')].filter(isUnmarked);
    return elements.flatMap((element) =>
        [
            ...[...element.childNodes]
                .filter((node) => node.nodeType === Node.TEXT_NODE)
                .map((node) => node.textContent ?? '')
                .map((text) =>
                    element.localName === 'title' ? `tab=${text}` : text,
                ),
            ...['alt', 'aria-description', 'aria-label', 'placeholder', 'title']
                .filter((name) => element.hasAttribute(name))
                .map((name) => `${name}=${element.getAttribute(name) ?? ''}`),
        ].filter((text) => persian.test(text)),
    );
}
