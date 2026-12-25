type OutsidePress = CustomEvent<{ originalEvent: Event }>;

export function keepOpenForToasts(event: OutsidePress): void {
    const { target } = event.detail.originalEvent;
    if (target instanceof Element && target.closest('[data-sonner-toaster]')) {
        event.preventDefault();
    }
}
