import { type ReactNode, useId } from 'react';

import { Label } from '~/components/ui/label';

export const PUBLIC_INPUT = 'h-11 scroll-mt-12 rounded-md px-3';

interface FieldControl {
    readonly 'aria-describedby': string | undefined;
    readonly 'aria-invalid': boolean;
    readonly 'aria-required': true;
    readonly id: string;
}

export function PublicField({
    children,
    isInvalid,
    label,
    problem,
}: Readonly<{
    children: (control: FieldControl) => ReactNode;
    isInvalid: boolean;
    label: string;
    problem: null | string;
}>) {
    const id = useId();
    const problemId = useId();
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            {children({
                'aria-describedby': problem === null ? undefined : problemId,
                'aria-invalid': isInvalid,
                'aria-required': true,
                id,
            })}
            {problem === null ? null : (
                <p className="text-sm/relaxed text-destructive" id={problemId}>
                    {problem}
                </p>
            )}
        </div>
    );
}
