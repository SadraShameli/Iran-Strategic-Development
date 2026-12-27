import { Fragment } from 'react';
import { Text } from 'react-email';

const LINE_END = /\r?\n/u;

export function Written({
    className,
    text,
}: {
    readonly className: string;
    readonly text: string;
}) {
    return (
        <Text className={className} dir="auto">
            {text.split(LINE_END).map((line, place) => (
                <Fragment key={`${String(place)} ${line}`}>
                    {place > 0 && <br />}
                    {line}
                </Fragment>
            ))}
        </Text>
    );
}
