import { afterEach, describe, expect, it } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { BookText } from '~/components/book/BookText';
import { MarkedText } from '~/components/book/MarkedText';
import { entryName } from '~/lib/book/labels';
import { isolated } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';

const NAME = entryName({ label: 'Chapter 6', title: 'خاک و آب' });
const SENTENCE = `Moved “${isolated(NAME)}”.`;

describe('names of the book in a sentence', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('stay one element, so that a row does not tear the sentence apart', () => {
        view = mount(<MarkedText text={SENTENCE} />);
        const persian = view.container.querySelectorAll('[lang="fa"]');

        expect(view.container.childNodes).toHaveLength(1);
        expect(textOf(view.container)).toBe('Moved “Chapter 6: خاک و آب”.');
        expect([...persian].map((part) => textOf(part))).toEqual(['خاک و آب']);
        expect(persian[0]?.getAttribute('dir')).toBe('rtl');
    });

    it('need no mark on a Persian page, or without a Persian word', () => {
        view = mount(<MarkedText text="«خاک»" />, Locale.Persian);
        expect(view.container.innerHTML).toBe('«خاک»');
        view.unmount();

        view = mount(<MarkedText text="Undone." />);
        expect(view.container.innerHTML).toBe('Undone.');
    });

    it('are marked as a whole when all of the name is Persian', () => {
        view = mount(<BookText as="p" text="خاک و آب" />);
        const [name] = view.container.children;

        expect(name?.localName).toBe('p');
        expect(name?.getAttribute('lang')).toBe('fa');
        expect(name?.childElementCount).toBe(0);
        view.unmount();

        view = mount(<BookText text={NAME} />);
        expect(view.container.firstElementChild?.hasAttribute('lang')).toBe(
            false,
        );
    });
});
