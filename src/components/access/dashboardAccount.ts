export interface DashboardAccount {
    readonly member: MemberIdentity | null;
}

interface MemberIdentity {
    readonly email: string;
    readonly id: string;
    readonly name: string;
}
