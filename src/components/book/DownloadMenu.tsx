'use client';

import { DownloadIcon, FileDownIcon, PrinterIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { parsePageInput } from '~/components/book/bookLocation';
import { pageRangeHref } from '~/components/book/exportLinks';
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
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';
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

export function DownloadMenu({
    exports,
    fileName,
    href,
    onPrint,
    range,
}: DownloadMenuProps) {
    const t = useTranslations('book');
    const [isChoosingRange, setIsChoosingRange] = useState(false);
    return (
        <>
            <DropdownMenu>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <DropdownMenuTrigger asChild>
                            <Button
                                aria-label={t('download.label')}
                                disabled={href === null}
                                size="icon-sm"
                                variant="outline"
                            >
                                <DownloadIcon />
                            </Button>
                        </DropdownMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent>{t('download.label')}</TooltipContent>
                </Tooltip>
                {href === null ? null : (
                    <DropdownMenuContent align="end" className="w-60">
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
                                        >
                                            <FileDownIcon />
                                            {link.label}
                                        </a>
                                    </DropdownMenuItem>
                                ))}
                                {range ? (
                                    <DropdownMenuItem
                                        onSelect={() => {
                                            setIsChoosingRange(true);
                                        }}
                                    >
                                        <FileDownIcon />
                                        {t('download.pageRange')}
                                    </DropdownMenuItem>
                                ) : null}
                            </>
                        ) : null}
                    </DropdownMenuContent>
                )}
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

function PageRangeDialog({
    onClose,
    range,
}: Readonly<{ onClose: () => void; range: PageRangeChoice }>) {
    const id = useId();
    const t = useTranslations('book');
    const format = useFormat();
    const [first, setFirst] = useState(format.number(range.start));
    const [last, setLast] = useState(format.number(range.end));
    const start = parsePageInput(first, range.pageCount);
    const end = parsePageInput(last, range.pageCount);
    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
            open
        >
            <DialogContent className="sm:max-w-sm">
                <DialogHeader>
                    <DialogTitle>{t('download.rangeTitle')}</DialogTitle>
                    <DialogDescription>
                        {t('download.rangeDescription')}
                    </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-from`}>
                            {t('download.firstPage')}
                        </Label>
                        <Input
                            aria-invalid={start === null}
                            id={`${id}-from`}
                            inputMode="numeric"
                            onChange={(event) => {
                                setFirst(event.target.value);
                            }}
                            value={first}
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-to`}>
                            {t('download.lastPage')}
                        </Label>
                        <Input
                            aria-invalid={end === null}
                            id={`${id}-to`}
                            inputMode="numeric"
                            onChange={(event) => {
                                setLast(event.target.value);
                            }}
                            value={last}
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button onClick={onClose} variant="outline">
                        {t('download.cancel')}
                    </Button>
                    {start === null || end === null ? (
                        <Button disabled>
                            <FileDownIcon />
                            {t('download.confirm')}
                        </Button>
                    ) : (
                        <Button asChild>
                            <a
                                download=""
                                href={pageRangeHref(start, end)}
                                onClick={onClose}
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
