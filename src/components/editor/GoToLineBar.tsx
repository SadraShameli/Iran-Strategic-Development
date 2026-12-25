'use client';

import { XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type SyntheticEvent, useEffect, useRef, useState } from 'react';

import { ControlButton } from '~/components/toolbar/ControlButton';
import { Button } from '~/components/ui/button';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from '~/components/ui/input-group';
import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import { toAsciiDigits } from '~/lib/book/persian';
import { useFormat } from '~/lib/i18n/useFormat';

export interface GoToLineBarProps {
    readonly line: number;
    readonly lines: number;
    readonly onClose: () => void;
    readonly onGoTo: (line: number) => void;
}

export function GoToLineBar({
    line,
    lines,
    onClose,
    onGoTo,
}: GoToLineBarProps) {
    const format = useFormat();
    const t = useTranslations('editor.goToLine');
    const inputRef = useRef<HTMLInputElement>(null);
    const [value, setValue] = useState(() => format.number(line));
    const target = parseWholeNumber(toAsciiDigits(value.trim()));
    const isLine = target !== null && target >= 1 && target <= lines;

    useEffect(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
    }, []);

    const submit = (event: SyntheticEvent) => {
        event.preventDefault();
        if (isLine) onGoTo(target);
    };

    return (
        <form
            className="flex shrink-0 items-center gap-2 border-b toolbar-inset py-2 short:py-1"
            onSubmit={submit}
        >
            <InputGroup className="w-auto max-w-56 flex-1">
                <InputGroupInput
                    aria-invalid={value.trim() !== '' && !isLine}
                    aria-label={t('label')}
                    className="min-w-0 tabular-nums"
                    inputMode="numeric"
                    onChange={(event) => {
                        setValue(event.target.value);
                    }}
                    onKeyDown={(event) => {
                        if (event.key !== 'Escape') return;
                        event.preventDefault();
                        onClose();
                    }}
                    ref={inputRef}
                    value={value}
                />
                <InputGroupAddon align="inline-end">
                    <InputGroupText className="whitespace-nowrap tabular-nums">
                        {t('total', { total: format.number(lines) })}
                    </InputGroupText>
                </InputGroupAddon>
            </InputGroup>
            <Button disabled={!isLine} type="submit" variant="outline">
                {t('submit')}
            </Button>
            <ControlButton
                className="ms-auto"
                disabled={false}
                icon={XIcon}
                label={t('close')}
                onClick={onClose}
                variant="ghost"
            />
        </form>
    );
}
