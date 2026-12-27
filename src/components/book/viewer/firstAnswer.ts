export function firstAnswer(worker: Worker): Promise<void> {
    return new Promise((resolve, reject) => {
        worker.addEventListener(
            'message',
            () => {
                resolve();
            },
            { once: true },
        );
        worker.addEventListener(
            'error',
            ({ message }) => {
                reject(new Error(message || 'The worker did not start.'));
            },
            { once: true },
        );
    });
}
