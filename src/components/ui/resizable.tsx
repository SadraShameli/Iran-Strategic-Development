'use client';

import { cn } from 'cn';
import { GripVerticalIcon } from 'lucide-react';
import * as ResizablePrimitive from 'react-resizable-panels';

const TOUCH_TARGET = { coarse: 44, fine: 10 };

function ResizablePanelGroup({
    className,
    ...props
}: ResizablePrimitive.GroupProps) {
    return (
        <ResizablePrimitive.Group
            data-slot="resizable-panel-group"
            resizeTargetMinimumSize={TOUCH_TARGET}
            className={cn(
                'flex size-full aria-[orientation=vertical]:flex-col',
                className,
            )}
            {...props}
        />
    );
}

function ResizablePanel({ ...props }: ResizablePrimitive.PanelProps) {
    return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />;
}

function ResizableHandle({
    withHandle,
    className,
    ...props
}: ResizablePrimitive.SeparatorProps & {
    withHandle?: boolean;
}) {
    return (
        <ResizablePrimitive.Separator
            data-slot="resizable-handle"
            className={cn(
                'group/resizable relative flex w-px items-center justify-center bg-border transition-colors outline-none after:absolute after:inset-y-0 after:inset-s-1/2 after:w-1 after:-translate-x-1/2 after:transition-colors focus-visible:bg-ring focus-visible:after:bg-focus aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:after:inset-s-0 aria-[orientation=horizontal]:after:h-1 aria-[orientation=horizontal]:after:w-full aria-[orientation=horizontal]:after:translate-x-0 aria-[orientation=horizontal]:after:-translate-y-1/2 data-[separator=active]:bg-ring data-[separator=active]:after:bg-focus data-[separator=hover]:bg-input data-[separator=hover]:after:bg-input rtl:after:translate-x-1/2 rtl:aria-[orientation=horizontal]:after:translate-x-0 [&[aria-orientation=horizontal]>div]:rotate-90',
                className,
            )}
            {...props}
        >
            {withHandle && (
                <div className="z-10 flex h-8 w-4 shrink-0 items-center justify-center rounded-sm border border-input bg-card text-muted-foreground transition-colors group-focus-visible/resizable:border-ring group-data-[separator=active]/resizable:border-ring group-data-[separator=active]/resizable:text-foreground group-data-[separator=hover]/resizable:bg-popover group-data-[separator=hover]/resizable:text-foreground pointer-coarse:h-11 pointer-coarse:w-5">
                    <GripVerticalIcon className="size-3" />
                </div>
            )}
        </ResizablePrimitive.Separator>
    );
}

const BROWSER_STORAGE: ResizablePrimitive.LayoutStorage = {
    getItem: (key) => {
        try {
            return localStorage.getItem(key);
        } catch {
            return null;
        }
    },
    setItem: (key, value) => {
        try {
            localStorage.setItem(key, value);
        } catch {}
    },
};

function useSavedLayout(id: string) {
    const { defaultLayout, onLayoutChanged } =
        ResizablePrimitive.useDefaultLayout({
            id,
            onlySaveAfterUserInteractions: true,
            storage: BROWSER_STORAGE,
        });
    return { defaultLayout, onLayoutChanged };
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup, useSavedLayout };
