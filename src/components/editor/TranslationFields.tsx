'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
    TRANSLATED_LOCALES,
    type TranslatedLocale,
    type Translations,
} from '~/lib/book/translations';
import { directionOf, Locale } from '~/lib/i18n/Locale';
import type { MessageKey } from '~/lib/i18n/Translator';

const LANGUAGE_NAMES = {
    [Locale.Dutch]: 'dutch',
    [Locale.English]: 'english',
} as const satisfies Record<
    TranslatedLocale,
    MessageKey<'editor.entry.translations'>
>;

export function TranslationFields({
    hint,
    label,
    onChange,
    translations,
}: Readonly<{
    hint?: string;
    label: string;
    onChange: (translations: Translations) => void;
    translations: Translations;
}>) {
    const t = useTranslations('editor.entry.translations');
    const id = useId();
    return (
        <div
            aria-describedby={hint === undefined ? undefined : `${id}-hint`}
            aria-labelledby={`${id}-label`}
            className="flex flex-col gap-2 border-s-2 ps-3 text-xs text-muted-foreground"
            role="group"
        >
            <span id={`${id}-label`}>{label}</span>
            <div className="grid gap-2 sm:grid-cols-2">
                {TRANSLATED_LOCALES.map((locale) => (
                    <div className="flex flex-col gap-1" key={locale}>
                        <Label
                            className="text-xs font-normal"
                            htmlFor={`${id}-${locale}`}
                        >
                            {t(LANGUAGE_NAMES[locale])}
                        </Label>
                        <Input
                            className="text-start text-foreground"
                            dir={directionOf(locale)}
                            id={`${id}-${locale}`}
                            lang={locale}
                            onChange={(event) => {
                                onChange({
                                    ...translations,
                                    [locale]: event.target.value,
                                });
                            }}
                            value={translations[locale] ?? ''}
                        />
                    </div>
                ))}
            </div>
            {hint === undefined ? null : <p id={`${id}-hint`}>{hint}</p>}
        </div>
    );
}
