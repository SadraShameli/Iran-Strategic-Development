'use client';

import { cn } from 'cn';
import { ChevronDownIcon, ZoomInIcon, ZoomOutIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { type Zoom, ZoomPreset } from '~/components/book/viewer/types';
import {
    MAX_SCALE,
    MIN_SCALE,
    parseZoom,
    ZOOM_PRESETS,
    zoomLabel,
} from '~/components/book/viewer/zoom';
import { ViewerTool } from '~/components/book/viewerOptions';
import { ControlButton } from '~/components/toolbar/ControlButton';
import { useHiddenTools } from '~/components/toolbar/useHiddenTools';
import { Button } from '~/components/ui/button';
import { ButtonGroup } from '~/components/ui/button-group';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { IconTooltip } from '~/components/ui/tooltip';
import type { MessageKey } from '~/lib/i18n/Translator';
import { useFormat } from '~/lib/i18n/useFormat';

export interface ZoomControlProps {
    readonly disabled: boolean;
    readonly onZoom: (zoom: Zoom) => void;
    readonly onZoomIn: () => void;
    readonly onZoomOut: () => void;
    readonly place?: ZoomPlace;
    readonly scale: number;
    readonly zoom: Zoom;
}

export interface ZoomPlace {
    readonly arrow: string;
    readonly icon: string;
    readonly level: string;
    readonly name: string;
    readonly steps: string;
}

const PANE_PLACE: ZoomPlace = {
    arrow: '',
    icon: 'hidden',
    level: '@max-[10rem]:rounded-md! @max-[10rem]:border-s!',
    name: '@max-md:hidden',
    steps: '@max-[10rem]:hidden',
};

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
    place = PANE_PLACE,
    scale,
    zoom,
}: ZoomControlProps) {
    const t = useTranslations('book');
    const format = useFormat();
    const level = zoomLabel(zoom, scale, t, format);
    const { isHidden, onOpenChange, triggerRef } = useHiddenTools(
        '[data-slot="button-group"]',
    );
    return (
        <ButtonGroup aria-label={t('zoom.label')}>
            <ControlButton
                className={place.steps}
                disabled={disabled || scale <= MIN_SCALE}
                icon={ZoomOutIcon}
                label={t('zoom.out')}
                onClick={onZoomOut}
                shortcut="Control+-"
                tool={ViewerTool.ZoomSteps}
            />
            <DropdownMenu onOpenChange={onOpenChange}>
                <IconTooltip label={t('zoom.level')}>
                    <DropdownMenuTrigger asChild>
                        <Button
                            aria-label={`${t('zoom.level')}: ${level}`}
                            className={cn(
                                'min-w-7 px-1.5 font-normal tabular-nums has-[>svg]:px-1.5 pointer-coarse:min-w-11',
                                place.level,
                            )}
                            disabled={disabled}
                            ref={triggerRef}
                            size="sm"
                            variant="outline"
                        >
                            <ZoomInIcon className={place.icon} />
                            <span
                                className={cn(
                                    'min-w-14 px-1 text-start',
                                    place.name,
                                )}
                            >
                                {level}
                            </span>
                            <ChevronDownIcon
                                className={cn(
                                    'text-muted-foreground',
                                    place.arrow,
                                )}
                            />
                        </Button>
                    </DropdownMenuTrigger>
                </IconTooltip>
                <DropdownMenuContent align="center" className="min-w-40">
                    <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                        {t('zoom.now', { percent: format.percent(scale) })}
                    </DropdownMenuLabel>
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
                className={place.steps}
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
