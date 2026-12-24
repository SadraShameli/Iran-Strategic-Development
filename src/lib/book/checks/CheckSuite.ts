import type { Check, Finding } from '~/lib/book/checks/Check';

export class CheckSuite<S, C extends string> {
    constructor(private readonly checks: readonly Check<S, C>[]) {}

    run(subject: S): Finding<C>[] {
        return this.checks.flatMap((check) => check.inspect(subject));
    }
}
