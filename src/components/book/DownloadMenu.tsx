'use client';

import { DownloadIcon, FileDownIcon, PrinterIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';

import { parsePageInput } from '~/components/book/bookLocation';
import { pageRangeHref } from '~/components/book/exportLinks';
import { ViewerTool } from '~/components/book/viewerOptions';
import { useAfterClose } from '~/components/toolbar/useAfterClose';
import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { toast } from '~/components/ui/toast';
import { IconTooltip } from '~/components/ui/tooltip';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { useFormat } from '~/lib/i18n/useFormat';

export interface DownloadMenuProps {
    readonly exports: readonly ExportLink[];
    readonly fileName: string;
    readonly href: null | string;
    readonly onPrint: (href: string) => void;
    readonly range: null | PageRangeChoice;
}

export interface ExportLink {
    readonly fileName: string;
    readonly href: string;
    readonly label: string;
}

export interface PageRangeChoice {
    readonly end: number;
    readonly pageCount: number;
    readonly start: number;
}

export function DownloadItems({
    exports,
    fileName,
    href,
    onChooseRange,
    onPrint,
    range,
}: DownloadMenuProps & Readonly<{ onChooseRange: () => void }>) {
    const t = useTranslations('book');
    const sayPreparing = usePreparing();
    if (href === null) return null;
    return (
        <>
            <DropdownMenuItem asChild>
                <a download={fileName} href={href}>
                    <DownloadIcon />
                    {t('download.pdf')}
                </a>
            </DropdownMenuItem>
            <DropdownMenuItem
                onSelect={() => {
                    onPrint(href);
                }}
            >
                <PrinterIcon />
                {t('download.print')}
            </DropdownMenuItem>
            {range || exports.length > 0 ? (
                <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                        {t('download.export')}
                    </DropdownMenuLabel>
                    {exports.map((link) => (
                        <DropdownMenuItem asChild key={link.href}>
                            <a
                                download={link.fileName}
                                href={link.href}
                                onClick={sayPreparing}
                            >
                                <FileDownIcon />
                                {link.label}
                            </a>
                        </DropdownMenuItem>
                    ))}
                    {range ? (
                        <DropdownMenuItem onSelect={onChooseRange}>
                            <FileDownIcon />
                            {t('download.pageRange')}
                        </DropdownMenuItem>
                    ) : null}
                </>
            ) : null}
        </>
    );
}

export function DownloadMenu({
    className,
    ...download
}: DownloadMenuProps & Readonly<{ className?: string }>) {
    const { href, range } = download;
    const t = useTranslations('book');
    const triggerRef = useRef<HTMLButtonElement>(null);
    const { onCloseAutoFocus, run: runAfterClose } = useAfterClose();
    const [isChoosingRange, setIsChoosingRange] = useState(false);
    return (
        <>
            <DropdownMenu>
                <IconTooltip label={t('download.label')}>
                    <DropdownMenuTrigger asChild>
                        <Button
                            aria-label={t('download.label')}
                            className={className}
                            data-tool={ViewerTool.Download}
                            disabled={href === null}
                            ref={triggerRef}
                            size="icon-sm"
                            variant="outline"
                        >
                            <DownloadIcon />
                        </Button>
                    </DropdownMenuTrigger>
                </IconTooltip>
                <DropdownMenuContent
                    align="end"
                    className="w-60"
                    onCloseAutoFocus={onCloseAutoFocus}
                >
                    <DownloadItems
                        {...download}
                        onChooseRange={() => {
                            runAfterClose(() => {
                                triggerRef.current?.focus();
                                setIsChoosingRange(true);
                            });
                        }}
                    />
                </DropdownMenuContent>
            </DropdownMenu>
            {range && isChoosingRange ? (
                <PageRangeDialog
                    onClose={() => {
                        setIsChoosingRange(false);
                    }}
                    range={range}
                />
            ) : null}
        </>
    );
}

export function PageRangeDialog({
    onClose,
    range,
}: Readonly<{ onClose: () => void; range: PageRangeChoice }>) {
    const noticeId = useId();
    const confirmRef = useRef<HTMLAnchorElement>(null);
    const { handlers } = useReturnFocus();
    const sayPreparing = usePreparing();
    const t = useTranslations('book');
    const format = useFormat();
    const [first, setFirst] = useState(format.number(range.start));
    const [last, setLast] = useState(format.number(range.end));
    const start = parsePageInput(first, range.pageCount);
    const end = parsePageInput(last, range.pageCount);
    const isOutside = start === null || end === null;
    const isReversed = !isOutside && start > end;
    const confirm = () => {
        confirmRef.current?.click();
    };
    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
            open
        >
            <DialogContent className="sm:max-w-sm" {...handlers}>
                <DialogHeader>
                    <DialogTitle>{t('download.rangeTitle')}</DialogTitle>
                    <DialogDescription>
                        {t('download.rangeDescription')}
                    </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-2 gap-3">
                    <PageNumberField
                        isInvalid={start === null}
                        label={t('download.firstPage')}
                        noticeId={noticeId}
                        onChange={setFirst}
                        onEnter={confirm}
                        page={start}
                        value={first}
                    />
                    <PageNumberField
                        isInvalid={end === null || isReversed}
                        label={t('download.lastPage')}
                        noticeId={noticeId}
                        onChange={setLast}
                        onEnter={confirm}
                        page={end}
                        value={last}
                    />
                </div>
                <p
                    aria-live="polite"
                    className="-mt-1 min-h-5 text-sm text-destructive"
                    id={noticeId}
                >
                    {isOutside
                        ? t('pages.allowed', {
                              last: format.number(range.pageCount),
                          })
                        : null}
                    {isReversed ? t('download.rangeOrder') : null}
                </p>
                <DialogFooter>
                    <Button onClick={onClose} variant="outline">
                        {t('download.cancel')}
                    </Button>
                    {isOutside || isReversed ? (
                        <Button disabled>
                            <FileDownIcon />
                            {t('download.confirm')}
                        </Button>
                    ) : (
                        <Button asChild>
                            <a
                                download=""
                                href={pageRangeHref(start, end)}
                                onClick={() => {
                                    sayPreparing();
                                    onClose();
                                }}
                                ref={confirmRef}
                            >
                                <FileDownIcon />
                                {t('download.confirm')}
                            </a>
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function PageNumberField({
    isInvalid,
    label,
    noticeId,
    onChange,
    onEnter,
    page,
    value,
}: Readonly<{
    isInvalid: boolean;
    label: string;
    noticeId: string;
    onChange: (value: string) => void;
    onEnter: () => void;
    page: null | number;
    value: string;
}>) {
    const id = useId();
    const format = useFormat();
    return (
        <div className="flex flex-col gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
                aria-describedby={isInvalid ? noticeId : undefined}
                aria-invalid={isInvalid}
                enterKeyHint="go"
                id={id}
                inputMode="numeric"
                onBlur={() => {
                    if (page !== null) onChange(format.number(page));
                }}
                onChange={(event) => {
                    onChange(event.target.value);
                }}
                onKeyDown={(event) => {
                    if (event.key !== 'Enter') return;
                    event.preventDefault();
                    onEnter();
                }}
                value={value}
            />
        </div>
    );
}

function usePreparing(): () => void {
    const t = useTranslations('book');
    return () => {
        toast.info(t('download.preparing'));
    };
}
