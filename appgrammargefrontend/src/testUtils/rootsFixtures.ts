//rootsFixtures.ts

// Small roots for the tests of the hooks that load roots into rootsRepo and clear them.
// They mirror the real data: the compound თვითსჯულ (62842) comes from the bases of the roots
// სჯულ and თვით, so it and its inflection belong to both roots.

import type {
    DerivationBranchModel,
    InflectionVerbCompositionRedModel,
    NounInflectionRedModel,
    RootFullModel,
    VerbInflectionRedModel,
} from "../redux/types/rootsTypes";

function branch(dbrId: number, dbrBaseName: string, parentBranchIds: number[] = []): DerivationBranchModel {
    return {
        dbrId,
        brLevel: parentBranchIds.length === 0 ? 1 : 2,
        drtId: 0,
        dbrBaseName,
        recordStatusId: 2,
        referenceId: null,
        creator: "tester",
        classifierId: 14,
        derivationFormulaId: null,
        basePhoneticsCombId: null,
        freeMorphFormId: null,
        derivationPredecessors: parentBranchIds.map((parentBranchId, baseNom) => ({
            baseNom,
            parentBranchId,
            phoneticsChangeId: null,
            phoneticsTypeId: 0,
        })),
    };
}

function inflectionPredecessors(parentBranchId: number) {
    return [{ baseNom: 0, parentBranchId, phoneticsTypeId: null, phoneticsChangeId: null }];
}

function nounInflection(infId: number, infName: string, parentBranchId: number): NounInflectionRedModel {
    return {
        infId,
        inflectionTypeId: 1,
        infName,
        infSamples: null,
        nounParadigmId: 22,
        nounPartOfSpeechId: 2,
        iftFileName: "Olive",
        recordStatusId: 2,
        referenceId: null,
        creator: "tester",
        classifierId: 14,
        inflectionPredecessors: inflectionPredecessors(parentBranchId),
    };
}

function verbInflection(infId: number, infName: string, parentBranchId: number): VerbInflectionRedModel {
    return {
        infId,
        inflectionTypeId: 2,
        infName,
        infSamples: null,
        verbParadigmId: 1,
        verbTypeId: 1,
        verbPluralityTypeId: 1,
        verbRowFilterId: 1,
        personVariabilityCombinationId: 1,
        freeMorphFormId: null,
        iftFileName: "Olive",
        recordStatusId: 2,
        referenceId: null,
        creator: "tester",
        classifierId: 14,
        inflectionPredecessors: inflectionPredecessors(parentBranchId),
    };
}

function verbComposition(ivcId: number, parentInflectionIds: number[]): InflectionVerbCompositionRedModel {
    return {
        ivcId,
        ivcName: null,
        ivcSamples: null,
        recordStatusId: 2,
        referenceId: null,
        creator: "tester",
        classifierId: 14,
        inflectionVerbCompositionPredecessors: parentInflectionIds.map((parentInflectionId, parentNom) => ({
            parentNom,
            parentInflectionId,
            lastMorphemeRangeId: null,
        })),
    };
}

type RootRecords = Partial<Pick<RootFullModel, "verbInflections" | "nounInflections" | "inflectionVerbCompositions">>;

// the first branch is the root's own base
function root(rootId: number, rootName: string, branches: DerivationBranchModel[], records: RootRecords = {}): RootFullModel {
    return {
        root: { rootId, rootName, rootHomonymIndex: 0, rootNote: null, rootFirstBranchId: branches[0].dbrId },
        branches,
        verbInflections: [],
        nounInflections: [],
        inflectionVerbCompositions: [],
        ...records,
    };
}

const compound = branch(62842, "თვითსჯულ", [63451, 84]);
const compoundInflection = nounInflection(53622, "თვითსჯულ-ი", 62842);

// derivation 80 სჯულის, inflection 95355 სჯულ-ი
export const sjul = root(11872, "სჯულ", [branch(84, "სჯულ"), branch(80, "სჯულის", [84]), compound], {
    nounInflections: [nounInflection(95355, "სჯულ-ი", 84), compoundInflection],
});
export const tvit = root(2620, "თვით", [branch(63451, "თვით"), compound], { nounInflections: [compoundInflection] });

// verb composition 9000 is made of the verbs 3100 წერს and 4100 კითხულობს
const composition = verbComposition(9000, [3100, 4100]);
export const wer = root(3000, "წერ", [branch(3001, "წერ")], {
    verbInflections: [verbInflection(3100, "წერს", 3001)],
    inflectionVerbCompositions: [composition],
});
export const kitkh = root(4000, "კითხ", [branch(4001, "კითხ")], {
    verbInflections: [verbInflection(4100, "კითხულობს", 4001)],
    inflectionVerbCompositions: [composition],
});

// a root that none of the records above needs
export const kar = root(500, "ქარ", [branch(501, "ქარ")]);
