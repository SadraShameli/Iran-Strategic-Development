import { describe, expect, it } from 'vitest';

import { Check, type Finding, Severity } from '~/lib/book/checks/Check';
import { CheckSuite } from '~/lib/book/checks/CheckSuite';

enum ProbeCode {
    Empty = 'empty',
    Long = 'long',
}

class EmptyTextCheck extends Check<string, ProbeCode> {
    readonly code = ProbeCode.Empty;
    readonly severity = Severity.Error;

    inspect(text: string): Finding<ProbeCode>[] {
        return text === '' ? [this.finding('no text')] : [];
    }
}

class LongTextCheck extends Check<string, ProbeCode> {
    readonly code = ProbeCode.Long;
    readonly severity = Severity.Warning;

    inspect(text: string): Finding<ProbeCode>[] {
        return text.length > 5
            ? [this.finding(`${text.length} characters`, { samples: [text] })]
            : [];
    }
}

describe('Check', () => {
    it('stamps its code and severity on every finding and defaults to no samples', () => {
        expect(new EmptyTextCheck().inspect('')).toEqual([
            {
                code: ProbeCode.Empty,
                message: 'no text',
                samples: [],
                severity: Severity.Error,
            },
        ]);
    });
});

describe('CheckSuite', () => {
    const suite = new CheckSuite([new LongTextCheck(), new EmptyTextCheck()]);

    it('runs every check in order and collects their findings', () => {
        expect(suite.run('طولانی‌تر')).toEqual([
            {
                code: ProbeCode.Long,
                message: '9 characters',
                samples: ['طولانی‌تر'],
                severity: Severity.Warning,
            },
        ]);
        expect(suite.run('').map((finding) => finding.code)).toEqual([
            ProbeCode.Empty,
        ]);
    });

    it('returns nothing when no check fires or there are no checks', () => {
        expect(suite.run('کوتاه')).toEqual([]);
        expect(new CheckSuite<string, ProbeCode>([]).run('anything')).toEqual(
            [],
        );
    });
});
