import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { Activity } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { PageSurface } from '~/components/surface/PageSurface';
import { Surface } from '~/components/surface/Surface';

const STYLES = 'src/styles';

function Pages({ open }: Readonly<{ open: Surface }>) {
    return Object.values(Surface).map((surface) => (
        <Activity key={surface} mode={surface === open ? 'visible' : 'hidden'}>
            <PageSurface surface={surface} />
        </Activity>
    ));
}

describe('the page the whole document is styled for', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('is the one that is shown, also when another stays in the background', () => {
        const { dataset } = document.documentElement;
        view = mount(<Pages open={Surface.Front} />);
        expect(dataset.surface).toBe('front');

        view.rerender(<Pages open={Surface.Workspace} />);
        expect(dataset.surface).toBe('workspace');

        view.rerender(<Pages open={Surface.Front} />);
        expect(dataset.surface).toBe('front');

        view.unmount();
        view = undefined;
        expect(dataset.surface).toBeUndefined();
    });

    it('is never guessed from what the document holds, where left pages stay', () => {
        const rules = readdirSync(STYLES).flatMap(
            (file) =>
                readFileSync(path.join(STYLES, file), 'utf8').match(
                    /(?:^|[\s,])(?::root|body|html)\S*:has\([^{]*\{/gmu,
                ) ?? [],
        );

        expect(rules).toHaveLength(2);
        for (const rule of rules) {
            expect(rule.match(/\[data-state='open'\]/gu)).toHaveLength(
                rule.match(/:not\(\s*\[style\*='display: none'\]\s*\)/gu)
                    ?.length ?? 0,
            );
        }
    });

    it('is not laid out for a failure on a page that was left', () => {
        const layout = readFileSync(
            'src/app/[locale]/(dashboard)/layout.tsx',
            'utf8',
        );

        const styles = readFileSync(path.join(STYLES, 'globals.css'), 'utf8');
        const variants =
            styles.match(/@custom-variant with-(?:ended|failed)-.*/gu) ?? [];

        expect(variants).toHaveLength(2);
        for (const variant of variants) {
            expect(variant).toContain(
                ":not([style*='display: none'], [style*='display: none'] *)",
            );
        }
        expect(layout).toContain('with-failed-load:');
        expect(layout).not.toMatch(
            /has-data-\[slot=(?:ended-login|failed-load)\]/u,
        );
    });
});
