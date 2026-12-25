import { describe, expect, it } from 'vitest';

import { worstOf } from '~/components/overview/severity';
import { Severity } from '~/lib/book/checks/Check';

const { Error: BROKEN, Info: REMARK, Warning: WARNING } = Severity;

describe('the worst of some findings', () => {
    it.each([
        [[REMARK], REMARK],
        [[WARNING, REMARK], WARNING],
        [[REMARK, WARNING], WARNING],
        [[WARNING, BROKEN, REMARK], BROKEN],
    ] as const)('of %j is %s', ([first, ...others], worst) => {
        expect(worstOf(first, ...others)).toBe(worst);
    });
});
