'use client';

import { ChevronDownIcon, ZoomInIcon, ZoomOutIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { MessageKey } from '~/lib/i18n/Translator';

import { ControlButton } from '~/components/book/ControlButton';
import { useHiddenTools } from '~/components/book/useHiddenTools';
import { type Zoom, ZoomPreset } from '~/components/book/viewer/types';
import {
    MAX_SCALE,
    MIN_SCALE,
    parseZoom,
    ZOOM_PRESETS,
    zoomLabel,
} from '~/components/book/viewer/zoom';
import { ViewerTool } from '~/components/book/viewerOptions';
import { Button } from '~/components/ui/button';
import { ButtonGroup } from '~/components/ui/button-group';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useFormat } from '~/lib/i18n/useFormat';

export interface ZoomControlProps {
    readonly disabled: boolean;
    readonly onZoom: (zoom: Zoom) => void;
    readonly onZoomIn: () => void;
    readonly onZoomOut: () => void;
    readonly scale: number;
    readonly zoom: Zoom;
}

const FIT_OPTIONS: readonly {
    readonly label: MessageKey<'book'>;
    readonly value: ZoomPreset;
}[] = [
    { label: 'zoom.fitWidth', value: ZoomPreset.PageWidth },
    { label: 'zoom.fitPage', value: ZoomPreset.PageFit },
    { label: 'zoom.automatic', value: ZoomPreset.Auto },
];

export function ZoomControl({
    disabled,
    onZoom,
    onZoomIn,
    onZoomOut,
    scale,
    zoom,
}: ZoomControlProps) {
    const t = useTranslations('book');
    const format = useFormat();
    const { isHidden, onOpenChange, triggerRef } = useHiddenTools(
        '[data-slot="button-group"]',
    );
    return (
        <ButtonGroup aria-label={t('zoom.label')}>
            <ControlButton
                className="hidden @min-[10rem]:inline-flex"
                disabled={disabled || scale <= MIN_SCALE}
                icon={ZoomOutIcon}
                label={t('zoom.out')}
                onClick={onZoomOut}
                shortcut="Control+-"
                tool={ViewerTool.ZoomSteps}
            />
            <DropdownMenu onOpenChange={onOpenChange}>
                <DropdownMenuTrigger asChild>
                    <Button
                        aria-label={t('zoom.level')}
                        className="w-7 font-normal tabular-nums has-[>svg]:px-0 @max-[10rem]:rounded-md! @max-[10rem]:border-s! @md:w-24 @md:justify-between @md:has-[>svg]:px-2.5"
                        disabled={disabled}
                        ref={triggerRef}
                        size="sm"
                        variant="outline"
                    >
                        <span className="hidden @md:inline">
                            {zoomLabel(zoom, scale, t, format)}
                        </span>
                        <ChevronDownIcon className="text-muted-foreground" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-40">
                    {isHidden(ViewerTool.ZoomSteps) ? (
                        <>
                            <DropdownMenuItem
                                disabled={scale >= MAX_SCALE}
                                onSelect={onZoomIn}
                            >
                                <ZoomInIcon />
                                {t('zoom.in')}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                disabled={scale <= MIN_SCALE}
                                onSelect={onZoomOut}
                            >
                                <ZoomOutIcon />
                                {t('zoom.out')}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                        </>
                    ) : null}
                    <DropdownMenuRadioGroup
                        onValueChange={(value) => {
                            onZoom(parseZoom(value));
                        }}
                        value={String(zoom)}
                    >
                        {ZOOM_PRESETS.map((preset) => (
                            <DropdownMenuRadioItem
                                className="tabular-nums"
                                key={preset}
                                value={String(preset)}
                            >
                                {zoomLabel(preset, preset, t, format)}
                            </DropdownMenuRadioItem>
                        ))}
                        <DropdownMenuSeparator />
                        {FIT_OPTIONS.map(({ label, value }) => (
                            <DropdownMenuRadioItem key={value} value={value}>
                                {t(label)}
                            </DropdownMenuRadioItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuContent>
            </DropdownMenu>
            <ControlButton
                className="hidden @min-[10rem]:inline-flex"
                disabled={disabled || scale >= MAX_SCALE}
                icon={ZoomInIcon}
                label={t('zoom.in')}
                onClick={onZoomIn}
                shortcut="Control+="
                tool={ViewerTool.ZoomSteps}
            />
        </ButtonGroup>
    );
}
