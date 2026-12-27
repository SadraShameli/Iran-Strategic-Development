import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type FakeAnswer, FakeLettermint } from '~tests/stubs/fake-lettermint';

import { askLettermint, Fault } from '~/server/email/lettermint';

const SECRET = 'reader@example.org';
const BODY = JSON.stringify({
    from: 'Garden <garden@example.org>',
    headers: {},
    html: '<p>Basil</p>',
    subject: 'Basil',
    text: 'Basil',
    to: [SECRET],
});

let fake: FakeLettermint;

beforeAll(async () => {
    fake = await FakeLettermint.start();
});

afterAll(async () => {
    await fake.stop();
});

function ask(id = crypto.randomUUID()) {
    return askLettermint(
        { from: '', token: 'lm_test', url: fake.url },
        { body: BODY, id },
    );
}

const REFUSED = { message: SECRET };

function refusing(status: number, body: unknown = REFUSED): FakeAnswer {
    return { body, isTaken: false, status };
}

const wrong = (field: string) => ({
    errors: { [field]: [SECRET] },
    message: SECRET,
});
const conflict = (reason: string, isUnknown: boolean) => ({
    error: { details: { outcome_unknown: isUnknown, reason } },
});

describe('what the answer of Lettermint means', () => {
    it('is nothing when the mail was taken, also when it is asked twice', async () => {
        const id = crypto.randomUUID();
        const before = fake.delivered.length;

        await expect(ask(id)).resolves.toBeNull();
        await expect(ask(id)).resolves.toBeNull();

        expect(fake.delivered).toHaveLength(before + 1);
        expect(fake.asked.at(-1)).toEqual({
            body: BODY,
            key: id,
            token: 'lm_test',
        });
    });

    it.each([
        [refusing(400), Fault.Setup],
        [refusing(401), Fault.Setup],
        [refusing(403), Fault.Setup],
        [refusing(404), Fault.Setup],
        [refusing(422, wrong('from')), Fault.Setup],
        [refusing(422), Fault.Setup],
        [
            refusing(422, { errors: { from: [SECRET], 'to.0': [SECRET] } }),
            Fault.Setup,
        ],
        [refusing(302), Fault.Setup],
        [refusing(422, wrong('to.0')), Fault.Mail],
        [refusing(422, wrong('reply_to.0')), Fault.Mail],
        [refusing(413), Fault.Mail],
        [refusing(429), Fault.Trouble],
        [refusing(409), Fault.Unknown],
        [
            refusing(409, conflict('concurrent_idempotent_requests', false)),
            Fault.Unknown,
        ],
        [
            refusing(409, conflict('concurrent_idempotent_requests', true)),
            Fault.Blocked,
        ],
        [
            refusing(409, conflict('invalid_idempotent_request', false)),
            Fault.Blocked,
        ],
        [refusing(500), Fault.Unknown],
        [refusing(502, `<h1>${SECRET}</h1>`), Fault.Unknown],
        [refusing(200, 'no json'), Fault.Unknown],
        [refusing(202, { status: 'pending' }), Fault.Unknown],
    ])('%j is a fault of the kind %s', async (answer, fault) => {
        fake.answerWith(answer);

        const refusal = await ask();

        expect(refusal).toEqual({
            fault,
            reason: `status_${String(answer.status)}`,
            waitMs: 0,
        });
        expect(JSON.stringify(refusal)).not.toContain(SECRET);
    });

    it.each([
        ['120', 120_000],
        ['999999999', 24 * 3_600_000],
        ['Sun, 27 Dec 2026 18:00:00 GMT', 0],
        ['-5', 0],
    ])('waits as long as "Retry-After: %s" asks', async (header, waitMs) => {
        fake.answerWith({
            ...refusing(429),
            headers: { 'retry-after': header },
        });

        await expect(ask()).resolves.toMatchObject({ waitMs });
    });

    it('is a doubt when the connection breaks', async () => {
        fake.answerWith({ isBroken: true, isTaken: true });

        await expect(ask()).resolves.toMatchObject({
            fault: Fault.Unknown,
            reason: 'ECONNRESET',
        });
    });

    it('is no doubt when there never was a connection', async () => {
        const gone = await FakeLettermint.start();
        const { url } = gone;
        await gone.stop();

        await expect(
            askLettermint(
                { from: '', token: 'lm_test', url },
                { body: BODY, id: crypto.randomUUID() },
            ),
        ).resolves.toMatchObject({
            fault: Fault.Trouble,
            reason: 'ECONNREFUSED',
        });
    });

    it('is a doubt when no answer comes in time', async () => {
        fake.answerWith({ afterMs: 11_000, isTaken: true });

        await expect(ask()).resolves.toMatchObject({
            fault: Fault.Unknown,
            reason: 'TimeoutError',
        });
    });
});
