'use client';

import {
    CircleCheckIcon,
    InfoIcon,
    Loader2Icon,
    OctagonXIcon,
    TriangleAlertIcon,
    XIcon,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

import { buttonVariants } from '~/components/ui/button';
import { useIsScreen } from '~/hooks/useIsScreen';

const SMALL_SCREEN = '(width < 40rem), (height < 40rem)';
const READING_TIME_MS = 8000;

const TOAST_CLASSES = {
    actionButton: buttonVariants({
        className: 'col-start-2 mt-1.5 justify-self-start',
        size: 'sm',
    }),
    closeButton: buttonVariants({
        className:
            'order-last col-start-3 row-start-1 -me-1.5 -mt-0.5 border-0! bg-transparent! text-muted-foreground! hover:bg-accent! hover:text-foreground! pointer-coarse:-me-2.5 pointer-coarse:-mt-3',
        size: 'icon-xs',
        variant: 'ghost',
    }),
    content: 'col-start-2 row-start-1 flex min-w-0 flex-col gap-0.5',
    description: 'text-muted-foreground!',
    icon: 'col-start-1 row-start-1 mt-0.5',
    title: 'font-medium',
    toast: 'pointer-events-auto grid w-(--width) max-[600px]:w-full! grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2.5 rounded-lg border bg-popover p-3 font-sans text-sm text-popover-foreground shadow-md focus-visible:ring-3 focus-visible:ring-focus',
} as const;

const Toaster = ({
    closeLabel,
    ...props
}: ToasterProps & { closeLabel: string }) => {
    const { theme = 'system' } = useTheme();
    const isSmall = useIsScreen(SMALL_SCREEN);
    const side = props.dir === 'rtl' ? 'bottom-left' : 'bottom-right';

    return (
        <Sonner
            theme={theme as NonNullable<ToasterProps['theme']>}
            className="toaster group max-[600px]:w-auto!"
            closeButton
            duration={READING_TIME_MS}
            icons={{
                success: <CircleCheckIcon className="size-4" />,
                info: <InfoIcon className="size-4" />,
                warning: <TriangleAlertIcon className="size-4" />,
                error: <OctagonXIcon className="size-4 text-destructive" />,
                loading: <Loader2Icon className="size-4 animate-spin" />,
                close: <XIcon className="size-4" />,
            }}
            mobileOffset={8}
            position={isSmall ? 'top-center' : side}
            style={{ '--width': '20rem' } as React.CSSProperties}
            toastOptions={{
                classNames: TOAST_CLASSES,
                closeButtonAriaLabel: closeLabel,
                unstyled: true,
            }}
            {...props}
        />
    );
};

export { Toaster };
