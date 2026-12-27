'use client';

import { type ComponentType, useState } from 'react';

import { WaitingWindow } from '~/components/state/WaitingWindow';
import { useAhead } from '~/hooks/useAhead';
import { useLazyPart } from '~/hooks/useLazyPart';
import { type LazyPart, PartState } from '~/lib/request/LazyPart';

export interface LazyWindowProps {
    readonly isOpen: boolean;
    readonly onCloseAutoFocus: (event: Event) => void;
    readonly onOpenChange: (isOpen: boolean) => void;
}

type Lazy<Props> = Readonly<{
    part: LazyPart<ComponentType<Props>>;
    window: Props;
}>;

export function LazyWindow<Props extends LazyWindowProps>(props: Lazy<Props>) {
    const [wasOpened, setWasOpened] = useState(false);
    useAhead(props.part);
    if (props.window.isOpen && !wasOpened) setWasOpened(true);
    return wasOpened ? <OpenedWindow {...props} /> : null;
}

function OpenedWindow<Props extends LazyWindowProps>({
    part,
    window,
}: Lazy<Props>) {
    const loaded = useLazyPart(part);
    if (loaded.state === PartState.Ready) {
        const { part: Shown } = loaded;
        return <Shown {...window} />;
    }
    return window.isOpen ? (
        <WaitingWindow
            hasFailed={loaded.state === PartState.Failed}
            onClose={() => {
                window.onOpenChange(false);
            }}
            onCloseAutoFocus={window.onCloseAutoFocus}
            part={part}
        />
    ) : null;
}
