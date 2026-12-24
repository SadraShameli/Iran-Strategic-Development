'use client';

import {
    ChevronDownIcon,
    ChevronUpIcon,
    SearchIcon,
    XIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, useEffect, useRef } from 'react';

import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';

export interface EditorSearchBarProps {
    readonly onClose: () => void;
    readonly onNext: () => void;
    readonly onPrevious: () => void;
    readonly onQueryChange: (query: string) => void;
    readonly query: string;
}

export function EditorSearchBar({
    onClose,
    onNext,
    onPrevious,
    onQueryChange,
    query,
}: EditorSearchBarProps) {
    const t = useTranslations('editor.search');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
    }, []);

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            if (event.shiftKey) onPrevious();
            else onNext();
        } else if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
        }
    };

    return (
        <div className="flex shrink-0 items-center border-b bg-muted/30 px-3 py-2">
            <InputGroup className="max-w-xl bg-background">
                <InputGroupInput
                    aria-label={t('label')}
                    className="font-persian"
                    dir={query === '' ? undefined : 'auto'}
                    onChange={(event) => {
                        onQueryChange(event.target.value);
                    }}
                    onKeyDown={onKeyDown}
                    placeholder={t('placeholder')}
                    ref={inputRef}
                    value={query}
                />
                <InputGroupAddon>
                    <SearchIcon />
                </InputGroupAddon>
                <InputGroupAddon align="inline-end">
                    <InputGroupButton
                        aria-label={t('previous')}
                        onClick={onPrevious}
                        size="icon-xs"
                    >
                        <ChevronUpIcon />
                    </InputGroupButton>
                    <InputGroupButton
                        aria-label={t('next')}
                        onClick={onNext}
                        size="icon-xs"
                    >
                        <ChevronDownIcon />
                    </InputGroupButton>
                    <InputGroupButton
                        aria-label={t('close')}
                        onClick={onClose}
                        size="icon-xs"
                    >
                        <XIcon />
                    </InputGroupButton>
                </InputGroupAddon>
            </InputGroup>
        </div>
    );
}
