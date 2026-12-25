import { Fragment } from 'react';

const AFTER_SIGN = /(?<=[.@])/u;

export function BreakableAddress({ address }: Readonly<{ address: string }>) {
    return address.split(AFTER_SIGN).map((part, index) => (
        <Fragment key={`${String(index)}${part}`}>
            {index === 0 ? null : <wbr />}
            {part}
        </Fragment>
    ));
}
