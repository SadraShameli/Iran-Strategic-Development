import { type ReactNode, useId } from 'react';

import { Label } from '~/components/ui/label';

interface FieldControl {
    readonly 'aria-describedby': string | undefined;
    readonly 'aria-invalid': boolean;
    readonly 'aria-required': true;
    readonly id: string;
}

export function ContactField({
    children,
    isInvalid,
    label,
    problem,
}: Readonly<{
    children: (control: FieldControl) => ReactNode;
    isInvalid: boolean;
    label: string;
    problem: string;
}>) {
    const id = useId();
    const problemId = useId();
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            {children({
                'aria-describedby': isInvalid ? problemId : undefined,
                'aria-invalid': isInvalid,
                'aria-required': true,
                id,
            })}
            {isInvalid ? (
                <p className="text-sm/relaxed text-destructive" id={problemId}>
                    {problem}
                </p>
            ) : null}
        </div>
    );
}
