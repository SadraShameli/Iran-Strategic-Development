export function subscribeNever(): () => void {
    return unsubscribeNothing;
}

function unsubscribeNothing(): void {
    return;
}
