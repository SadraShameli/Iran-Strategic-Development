interface MailKind {
    readonly canWait?: boolean;
    readonly mostADay: number;
    readonly mostAMonth?: number;
    readonly mostToOneAnHour: number;
    readonly share?: number;
    readonly usefulForMs?: number;
}

export interface MailRules<Kind extends string = string> {
    readonly budget?: {
        readonly mostADay: number;
        readonly mostAMonth: number;
    };
    readonly kinds: Readonly<Record<Kind, MailKind>>;
    readonly mostADay: number;
}
