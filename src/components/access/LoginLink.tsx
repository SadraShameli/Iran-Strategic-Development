'use client';

import type { ComponentProps } from 'react';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';

import { Button } from '~/components/ui/button';
import { LOGIN_PATH } from '~/lib/access/privateRoutes';
import { Link } from '~/lib/i18n/navigation';

export function LoginLink({
    size = 'sm',
    variant = 'outline',
}: Pick<ComponentProps<typeof Button>, 'size' | 'variant'>) {
    const t = useTranslations('access');
    return (
        <Button
            asChild
            className={cn(
                'no-underline!',
                variant === 'outline' && 'my-1 text-foreground',
            )}
            size={size}
            variant={variant}
        >
            <Link href={LOGIN_PATH} target="_blank">
                {t('title')}
                <span className="sr-only">, {t('newTab')}</span>
            </Link>
        </Button>
    );
}
