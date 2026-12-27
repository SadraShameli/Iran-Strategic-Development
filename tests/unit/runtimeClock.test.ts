import { createRequire } from 'node:module';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { config } from 'zod';

const NativeDate = Date;
const load = createRequire(import.meta.url);
const CLOCK_WATCH = load.resolve(
    'next/dist/server/node-environment-extensions/date',
);

beforeEach(async () => {
    vi.resetModules();
    config({ jitless: false });
    vi.stubGlobal('Date', NativeDate);
    await import('../../scripts/program/prepare-runtime');
    Reflect.deleteProperty(load.cache, CLOCK_WATCH);
    load(CLOCK_WATCH);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

it('lets Next.js watch the clock without changing the built-in dates', () => {
    expect(Date).not.toBe(NativeDate);
    expect(new Date(5).constructor).toBe(Date);
    expect(Date.name).toBe(NativeDate.name);
    expect(NativeDate.prototype.constructor).toBe(NativeDate);
});

it('counts dates the system makes as dates', () => {
    expect(new Date(5) instanceof Date).toBe(true);
    expect(new NativeDate(5) instanceof Date).toBe(true);
    expect(structuredClone(new Date(5)) instanceof Date).toBe(true);
    expect({} instanceof Date).toBe(false);
});

it('keeps subclasses apart from plain dates', () => {
    class ZonedDate extends Date {}

    expect(new ZonedDate(5) instanceof ZonedDate).toBe(true);
    expect(new ZonedDate(5) instanceof Date).toBe(true);
    expect(new Date(5) instanceof ZonedDate).toBe(false);
});

it('has the methods of a date itself, for a library that copies them', () => {
    expect(Object.getOwnPropertyNames(Date.prototype).toSorted()).toEqual(
        Object.getOwnPropertyNames(NativeDate.prototype).toSorted(),
    );
    expect(Date.prototype.constructor).toBe(Date);
});

it('tells the time as before', () => {
    const before = NativeDate.now();

    expect(Date.now()).toBeGreaterThanOrEqual(before);
    expect(Date.UTC(2026, 11, 27)).toBe(NativeDate.UTC(2026, 11, 27));
    expect(Date.parse('2026-12-27')).toBe(NativeDate.parse('2026-12-27'));
    expect(new Date('2026-12-27').toISOString()).toBe(
        '2026-12-27T00:00:00.000Z',
    );
    expect(Reflect.apply(Date, undefined, [])).toBeTypeOf('string');
});

it('keeps Zod from writing code that the program can only interpret', () => {
    expect(config().jitless).toBe(true);
});
