import chalk from 'chalk';

export const ui = {
    fail(message: string): void {
        process.stderr.write(`${chalk.red('✗')} ${message}\n`);
    },
    heading(message: string): void {
        process.stdout.write(`\n${chalk.bold.cyan(message)}\n`);
    },
    line(message: string): void {
        process.stdout.write(`${message}\n`);
    },
    muted(message: string): void {
        process.stdout.write(`${chalk.dim(message)}\n`);
    },
    note(message: string): void {
        process.stdout.write(`${chalk.cyan('•')} ${message}\n`);
    },
    success(message: string): void {
        process.stdout.write(`${chalk.green('✓')} ${message}\n`);
    },
    warn(message: string): void {
        process.stdout.write(`${chalk.yellow('!')} ${message}\n`);
    },
};
