import '~/styles/front.css';

import type { ReactNode } from 'react';

import { StoryProvider } from '~/components/front/StoryProvider';
import { PageSurface } from '~/components/surface/PageSurface';
import { Surface } from '~/components/surface/Surface';

export default function FrontLayout({
    children,
}: Readonly<{ children: ReactNode }>) {
    return (
        <>
            <PageSurface surface={Surface.Front} />
            <StoryProvider>
                <div className="relative">{children}</div>
            </StoryProvider>
        </>
    );
}
