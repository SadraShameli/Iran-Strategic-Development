'use client';

import { Button } from '~/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';

export function FailureDetails({
    detail,
    label,
}: Readonly<{ detail: string; label: string }>) {
    return (
        <Collapsible asChild>
            <span className="mt-1 block">
                <CollapsibleTrigger asChild>
                    <Button
                        className="h-auto p-0 text-xs text-current underline underline-offset-4 pointer-coarse:min-h-11"
                        size="sm"
                        variant="link"
                    >
                        {label}
                    </Button>
                </CollapsibleTrigger>
                <CollapsibleContent asChild>
                    <bdi
                        className="mt-1 block text-start font-mono text-xs wrap-anywhere"
                        dir="ltr"
                        lang="en"
                    >
                        {detail}
                    </bdi>
                </CollapsibleContent>
            </span>
        </Collapsible>
    );
}
