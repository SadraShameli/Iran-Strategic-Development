import { cn } from 'cn';
import { MoveHorizontalIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
    type CSSProperties,
    type ReactNode,
    useCallback,
    useState,
} from 'react';

import { scrollRegion } from '~/components/research/scrollRegion';
import { directionOf, type TextDirection } from '~/lib/i18n/Locale';

export enum ContentLabel {
    Code = 'code',
    Table = 'table',
}

export interface SideScrollerProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly 'data-opened'?: true | undefined;
    readonly direction: TextDirection;
    readonly id?: string;
    readonly label: ContentLabel;
    readonly style?: CSSProperties;
}

interface Hidden {
    readonly after: boolean;
    readonly before: boolean;
}

const NOTHING_HIDDEN: Hidden = { after: false, before: false };
const FADE =
    'pointer-events-none absolute inset-y-px z-20 w-10 from-background to-transparent transition-opacity';

export function SideScroller({
    children,
    className,
    direction,
    label,
    style,
    ...anchor
}: SideScrollerProps) {
    const t = useTranslations('research.content');
    const locale = useLocale();
    const [hidden, setHidden] = useState(NOTHING_HIDDEN);
    const isWide = hidden.before || hidden.after;

    const watch = useCallback((box: HTMLDivElement | null) => {
        if (!box || typeof ResizeObserver === 'undefined') return;
        const update = (): void => {
            const next = hiddenBeside(box);
            setHidden((current) =>
                current.after === next.after && current.before === next.before
                    ? current
                    : next,
            );
        };
        const observer = new ResizeObserver(update);
        observer.observe(box);
        for (const child of box.children) observer.observe(child);
        box.addEventListener('scroll', update, { passive: true });
        return () => {
            observer.disconnect();
            box.removeEventListener('scroll', update);
        };
    }, []);

    return (
        <div className={className} style={style} {...anchor}>
            <div className="relative" dir={direction}>
                <div
                    className="rounded-[inherit] outline-none focus-visible:ring-3 focus-visible:ring-focus data-wide:max-h-[min(40rem,80cqh)] data-wide:overflow-auto"
                    data-slot="side-scroller"
                    data-wide={isWide || undefined}
                    ref={watch}
                    {...(isWide && scrollRegion(t(label)))}
                >
                    {children}
                </div>
                <span
                    aria-hidden
                    className={cn(
                        FADE,
                        'inset-s-0 rounded-s-md bg-linear-to-r rtl:bg-linear-to-l',
                        !hidden.before && 'opacity-0',
                    )}
                />
                <span
                    aria-hidden
                    className={cn(
                        FADE,
                        'inset-e-0 rounded-e-md bg-linear-to-l rtl:bg-linear-to-r',
                        !hidden.after && 'opacity-0',
                    )}
                />
            </div>
            {isWide && label === ContentLabel.Table ? (
                <p
                    className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"
                    dir={directionOf(locale)}
                    lang={locale}
                >
                    <MoveHorizontalIcon
                        aria-hidden
                        className="size-3.5 shrink-0"
                    />
                    {t('scrollTable')}
                </p>
            ) : null}
        </div>
    );
}

function hiddenBeside(box: HTMLElement): Hidden {
    const room = box.scrollWidth - box.clientWidth;
    const scrolled = Math.abs(box.scrollLeft);
    return { after: room - scrolled > 1, before: room > 1 && scrolled > 1 };
}
