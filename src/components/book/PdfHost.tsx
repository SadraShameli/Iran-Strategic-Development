import type { ComponentProps } from 'react';

export function PdfHost(props: Omit<ComponentProps<'div'>, 'className'>) {
    return (
        <div
            className="absolute inset-0 has-[>:focus-visible]:after:pointer-events-none has-[>:focus-visible]:after:absolute has-[>:focus-visible]:after:inset-0 has-[>:focus-visible]:after:z-20 has-[>:focus-visible]:after:outline-3 has-[>:focus-visible]:after:-outline-offset-3 has-[>:focus-visible]:after:outline-focus"
            {...props}
        />
    );
}
