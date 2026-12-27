import { useTranslations } from 'next-intl';

export function ErrorNumber({ number }: Readonly<{ number: string }>) {
    const t = useTranslations('common.problem');
    return (
        <p className="mt-4 text-sm text-muted-foreground">
            {t('errorNumber', { number })}
        </p>
    );
}
