let isTaken = false;

export function releaseSiteLeave(): void {
    isTaken = false;
}

export function takeSiteLeave(): boolean {
    if (isTaken) return false;
    isTaken = true;
    return true;
}
