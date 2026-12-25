export function focusField(form: HTMLFormElement, name: string): void {
    form.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`)?.focus();
}

export function formText(data: FormData, name: string): string {
    const value = data.get(name);
    return typeof value === 'string' ? value : '';
}
