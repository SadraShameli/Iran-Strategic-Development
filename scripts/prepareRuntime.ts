const NativeDate = Date;
const isInstance = Function.prototype[Symbol.hasInstance];
const statics = Object.getOwnPropertyDescriptors(NativeDate);
Reflect.deleteProperty(statics, 'prototype');

class RuntimeDate extends NativeDate {}

Object.defineProperties(RuntimeDate, {
    ...statics,
    [Symbol.hasInstance]: {
        value(this: DateConstructor, value: unknown): boolean {
            const isClock = this.prototype === RuntimeDate.prototype;
            return isInstance.call(isClock ? NativeDate : this, value);
        },
    },
});

const clock = new Proxy(RuntimeDate, { apply: () => NativeDate() });
Object.defineProperty(globalThis, 'Date', { value: clock });

Object.assign(globalThis, { __zod_globalConfig: { jitless: true } });
