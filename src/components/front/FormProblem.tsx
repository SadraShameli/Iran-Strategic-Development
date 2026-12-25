import { CircleAlertIcon } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

import { Alert, AlertDescription } from '~/components/ui/alert';

export function FormProblem({ children }: Readonly<{ children: ReactNode }>) {
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        box.current?.scrollIntoView({ block: 'nearest' });
    }, []);

    return (
        <Alert className="scroll-mb-4" ref={box} variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>{children}</AlertDescription>
        </Alert>
    );
}
