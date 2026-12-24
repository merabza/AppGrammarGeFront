//formulaTestStore.ts

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import alertReducer from "../appcarcass/redux/slices/alertSlice";
import dataTypesReducer from "../appcarcass/redux/slices/dataTypesSlice";
import masterDataReducer from "../appcarcass/redux/slices/masterdataSlice";
import userReducer from "../appcarcass/redux/slices/userSlice";
import type { DataTypeFfModel } from "../appcarcass/redux/types/dataTypesTypes";
import type {
    InflectionBlock,
    InflectionType,
    Morpheme,
    MorphemeRange,
    MorphemeRangeByInflectionBlock,
    NounParadigmFormula,
    VerbParadigmFormula,
    VerbPersonMarkerFormula,
} from "../masterData/mdTypes";
import type { NounParadigmFormulaFormData } from "../modelOverview/NounParadigmFormulaData";
import type { VerbParadigmFormulaFormData } from "../modelOverview/VerbParadigmFormulaData";
import type { VerbPersonMarkerFormulaFormData } from "../modelOverview/VerbPersonMarkerFormulaData";
import modelDataReducer from "../redux/slices/modelDataSlice";
import nounParadigmFormulasCrudReducer from "../redux/slices/nounParadigmFormulasCrudSlice";
import verbParadigmFormulasCrudReducer from "../redux/slices/verbParadigmFormulasCrudSlice";
import verbPersonMarkerFormulasCrudReducer from "../redux/slices/verbPersonMarkerFormulasCrudSlice";
import { morphemeRangeTables } from "./morphemeRangeTables";

// The part of the application store that the paradigm formula pages use in tests.
// The slices are registered here as well as in src/redux/store.ts.
const formulaReducer = combineReducers({
    alertState: alertReducer,
    masterDataState: masterDataReducer,
    userState: userReducer,
    dataTypesState: dataTypesReducer,
    nounParadigmFormulasCrudState: nounParadigmFormulasCrudReducer,
    verbParadigmFormulasCrudState: verbParadigmFormulasCrudReducer,
    verbPersonMarkerFormulasCrudState: verbPersonMarkerFormulasCrudReducer,
    modelDataState: modelDataReducer,
});

export type FormulaTestRootState = ReturnType<typeof formulaReducer>;

export interface FormulaTestStoreOptions {
    // whole master-data tables (mdataRepo)
    tables?: { [tableName: string]: unknown[] };
    // master data is being loaded: all of it, or the tables marked true
    mdWorkingOnLoad?: boolean;
    mdWorkingOnLoadingTables?: { [tableName: string]: boolean };
    dataTypes?: DataTypeFfModel[];
    alerts?: FormulaTestRootState["alertState"]["alert"];
    nounParadigmFormulaForEdit?: NounParadigmFormulaFormData | null;
    verbParadigmFormulaForEdit?: VerbParadigmFormulaFormData | null;
    verbPersonMarkerFormulaForEdit?: VerbPersonMarkerFormulaFormData | null;
    nounParadigmFormulas?: { [paradigmId: number]: NounParadigmFormula[] };
    verbParadigmFormulas?: { [paradigmId: number]: VerbParadigmFormula[] };
    verbPersonMarkerFormulas?: { [paradigmId: number]: VerbPersonMarkerFormula[] };
}

export function createFormulaTestStore(options: FormulaTestStoreOptions = {}) {
    const initial = formulaReducer(undefined, { type: "@@test/init" });
    const dataTypes = options.dataTypes ?? [];
    return configureStore({
        reducer: formulaReducer,
        preloadedState: {
            ...initial,
            alertState: { alert: options.alerts ?? {} },
            masterDataState: {
                ...initial.masterDataState,
                mdataRepo: (options.tables ?? {}) as FormulaTestRootState["masterDataState"]["mdataRepo"],
                mdWorkingOnLoad: options.mdWorkingOnLoad ?? false,
                mdWorkingOnLoadingTables: options.mdWorkingOnLoadingTables ?? {},
            },
            dataTypesState: {
                ...initial.dataTypesState,
                dataTypes,
                dataTypesByTableNames: Object.fromEntries(dataTypes.map((dt) => [dt.dtTable, dt])),
            },
            nounParadigmFormulasCrudState: {
                ...initial.nounParadigmFormulasCrudState,
                nounParadigmFormulaForEdit: options.nounParadigmFormulaForEdit ?? null,
            },
            verbParadigmFormulasCrudState: {
                ...initial.verbParadigmFormulasCrudState,
                verbParadigmFormulaForEdit: options.verbParadigmFormulaForEdit ?? null,
            },
            verbPersonMarkerFormulasCrudState: {
                ...initial.verbPersonMarkerFormulasCrudState,
                verbPersonMarkerFormulaForEdit: options.verbPersonMarkerFormulaForEdit ?? null,
            },
            modelDataState: {
                ...initial.modelDataState,
                nounParadigmFormulas: options.nounParadigmFormulas ?? {},
                verbParadigmFormulas: options.verbParadigmFormulas ?? {},
                verbPersonMarkerFormulas: options.verbPersonMarkerFormulas ?? {},
            },
        },
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
}

export type FormulaTestStore = ReturnType<typeof createFormulaTestStore>;

// the rights of the current user on a table
export function dataType(dtTable: string, rights: { create?: boolean; update?: boolean; delete?: boolean } = {}) {
    return {
        dtTable,
        dtName: dtTable,
        dtNameNominative: dtTable,
        dtNameGenitive: dtTable,
        idFieldName: "id",
        keyFieldName: null,
        nameFieldName: null,
        create: rights.create ?? true,
        update: rights.update ?? true,
        delete: rights.delete ?? true,
    } as DataTypeFfModel;
}

// --- the inflection model shared by the three paradigm formula editors -----------------------------------------------
// noun inflection uses morpheme group 10, verb inflection group 20;
// every range below is neither a base nor selectable, so any of its morphemes can be chosen

export const inflectionTypes: InflectionType[] = [
    {
        iftId: 1,
        iftKey: "Noun",
        iftName: "სახელი",
        morphemeGroupId: 10,
        iftFileName: "noun",
        iftSometimesAttachedParticleMorphemeRangeId: 0,
    },
    {
        iftId: 2,
        iftKey: "Verb",
        iftName: "ზმნა",
        morphemeGroupId: 20,
        iftFileName: "verb",
        iftSometimesAttachedParticleMorphemeRangeId: 0,
    },
];

export const inflectionBlocks: InflectionBlock[] = [
    { inbId: 1, inbKey: "NounRowsBlock", inflectionTypeId: 1, inbContainsNecessaryBase: false },
    { inbId: 2, inbKey: "VerbRowsBlock", inflectionTypeId: 2, inbContainsNecessaryBase: false },
    { inbId: 3, inbKey: "PersonMarkersBlock", inflectionTypeId: 2, inbContainsNecessaryBase: false },
];

export function range(mrId: number, morphemeGroupId: number, mrPosition: number, mrName: string): MorphemeRange {
    return {
        mrId,
        mrKey: `range${mrId}`,
        morphemeRangeNameId: mrId,
        mrName,
        morphemeGroupId,
        mrPosition,
        mrBaseNom: null,
        mrBaseRequired: false,
        mrSelectable: false,
        mrInflectionSelectable: false,
        mrVerbCompositionSelectable: false,
        minNom: 0,
        maxNom: 0,
    };
}

// listed out of position order on purpose
export const morphemeRanges: MorphemeRange[] = [
    range(101, 10, 1, "ბრუნვის ნიშანი"),
    range(100, 10, 0, "ფუძის ბოლო"),
    range(102, 10, 2, "ნაწილაკი"), // of the noun group, but not of the noun rows block
    range(201, 20, 3, "მწკრივის ნიშანი"),
    range(200, 20, 2, "თემის ნიშანი"),
    range(211, 20, 4, "სუფიქსი"),
    range(210, 20, 0, "პრეფიქსი"),
    range(900, 99, 0, "სხვა ჯგუფის რანგი"), // in every block, but of another morpheme group
];

export const morphemeRangesByInflectionBlocks: MorphemeRangeByInflectionBlock[] = [
    { inflectionBlockId: 1, morphemeRangeId: 100 },
    { inflectionBlockId: 1, morphemeRangeId: 101 },
    { inflectionBlockId: 1, morphemeRangeId: 900 },
    { inflectionBlockId: 2, morphemeRangeId: 200 },
    { inflectionBlockId: 2, morphemeRangeId: 201 },
    { inflectionBlockId: 2, morphemeRangeId: 900 },
    { inflectionBlockId: 3, morphemeRangeId: 210 },
    { inflectionBlockId: 3, morphemeRangeId: 211 },
    { inflectionBlockId: 3, morphemeRangeId: 900 },
];

export function morpheme(mrpId: number, morphemeRangeId: number, mrpNom: number, mrpName: string): Morpheme {
    return { mrpId, morphemeRangeId, mrpNom, mrpName, mrpMorpheme: mrpName, phoneticsTypeId: null };
}

// the morpheme with number 0 of a range is the empty one
export const morphemesQuery: Morpheme[] = [
    morpheme(1000, 100, 0, "∅ ფუძის ბოლო"),
    morpheme(1001, 100, 1, "ი"),
    morpheme(1010, 101, 0, "∅ ბრუნვის ნიშანი"),
    morpheme(1011, 101, 1, "მა"),
    morpheme(1012, 101, 2, "ის"),
    morpheme(1021, 102, 1, "ც"),
    morpheme(2000, 200, 0, "∅ თემის ნიშანი"),
    morpheme(2001, 200, 1, "ებ"),
    morpheme(2010, 201, 0, "∅ მწკრივის ნიშანი"),
    morpheme(2011, 201, 1, "ი"),
    morpheme(2012, 201, 2, "და"),
    morpheme(2100, 210, 0, "∅ პრეფიქსი"),
    morpheme(2101, 210, 1, "ვ"),
    morpheme(2102, 210, 2, "გ"),
    morpheme(2110, 211, 0, "∅ სუფიქსი"),
    morpheme(2111, 211, 1, "თ"),
    morpheme(9001, 900, 1, "x"),
];

export const inflectionTables = {
    ...morphemeRangeTables(morphemeRanges),
    MorphemesQuery: morphemesQuery,
    InflectionBlocks: inflectionBlocks,
    InflectionTypes: inflectionTypes,
    MorphemeRangesByInflectionBlocks: morphemeRangesByInflectionBlocks,
};
