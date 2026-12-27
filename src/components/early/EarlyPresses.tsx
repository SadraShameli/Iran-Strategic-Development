import { TriangleAlertIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    keepPresses,
    type PressSettings,
} from '~/components/early/keepPresses';
import { MISSING_PART_ID, PRESSES_READY } from '~/components/early/missingPart';
import { PressesReady } from '~/components/early/PressesReady';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';

const SETTINGS: PressSettings = {
    missingPartId: MISSING_PART_ID,
    readyEvent: PRESSES_READY,
};

export function EarlyPresses() {
    return (
        <script
            dangerouslySetInnerHTML={{
                __html: `(${keepPresses.toString()})(${JSON.stringify(SETTINGS)})`,
            }}
        />
    );
}

export function EarlyPressesAnswer() {
    const t = useTranslations('common');
    return (
        <>
            <Alert
                className="fixed inset-e-4 bottom-4 z-50 w-[min(24rem,calc(100vw-2rem))] pe-12 shadow-lg print:hidden"
                hidden
                id={MISSING_PART_ID}
                suppressHydrationWarning
            >
                <TriangleAlertIcon />
                <AlertDescription className="grid justify-items-start gap-2">
                    {t('missingPart.hint')}
                    <Button
                        data-reload=""
                        size="sm"
                        type="button"
                        variant="outline"
                    >
                        {t('missingPart.reload')}
                    </Button>
                </AlertDescription>
                <Button
                    aria-label={t('close')}
                    className="absolute inset-e-2 top-2"
                    data-close=""
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                >
                    <XIcon />
                </Button>
            </Alert>
            <PressesReady />
        </>
    );
}
