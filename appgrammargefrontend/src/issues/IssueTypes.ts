//IssueTypes.ts

export type IssueKind = object;
export type IssuePriority = object;
export type IssueStatus = object;
export interface IRecord {
    isdId: number;
}

export interface IRoot extends IRecord {
    rootId: number;
    rootName: string;
    rootHomonymIndex: number;
    rootNote: string;
}

//ჩანაწერის ძირების სიის ელემენტი
export interface IRootLink {
    rootId: number;
    rootName: string;
    rootHomonymIndex: number;
    rootNote: string;
}

//ჩანაწერის დერივაციების სიის ელემენტი
export interface IDerivationBranchLink extends IRootLink {
    derivationBranchId: number;
    dbrBaseName: string;
}

//საკითხის დერივაციების დეტალის ჩანაწერი ბადეში
export interface IIssueDetailDerivationBranch extends IRecord {
    roots: IRootLink[] | null;
}

//საკითხის ფლექსიების დეტალის ჩანაწერი ბადეში
export interface IIssueDetailInflection extends IRecord {
    infName: string;
    infSamples: string;
    derivationBranches: IDerivationBranchLink[] | null;
}
