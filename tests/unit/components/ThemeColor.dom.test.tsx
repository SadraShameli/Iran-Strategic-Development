import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeColor } from '~/components/ThemeColor';

import { mount, type Mounted } from './dom';

const theme = vi.hoisted(() => ({ resolvedTheme: 'dark' }));

vi.mock('next-themes', () => ({ useTheme: () => theme }));

function barColours(): (null | string)[] {
    return [...document.querySelectorAll('meta[name="theme-color"]')].map(
        (meta) => meta.getAttribute('content'),
    );
}

describe('ThemeColor', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('gives the browser bar the ground of the chosen theme', () => {
        theme.resolvedTheme = 'dark';
        view = mount(<ThemeColor />);
        expect(barColours()).toEqual(['#000000']);

        theme.resolvedTheme = 'light';
        view.rerender(<ThemeColor />);
        expect(barColours()).toEqual(['#ffffff']);
    });
});
