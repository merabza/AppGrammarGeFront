//InflectionEdit.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import alertReducer, {
    clearAllAlerts,
    setAlertApiLoadError,
    setAlertApiMutationError,
} from "../appcarcass/redux/slices/alertSlice";
import masterDataReducer, {
    setMultipleLookupTableData,
    setMultipleTableData,
} from "../appcarcass/redux/slices/masterdataSlice";
import userReducer from "../appcarcass/redux/slices/userSlice";
import type { IAppUser } from "../appcarcass/redux/types/authenticationTypes";
import type { Err } from "../appcarcass/redux/types/errorTypes";
import type { ILookup } from "../appcarcass/redux/types/masterdataTypes";
import type {
    InflectionBlock,
    InflectionType,
    Morpheme,
    MorphemeGroup,
    MorphemeRange,
    MorphemeRangeByInflectionBlock,
} from "../masterData/mdTypes";
import inflectionCrudReducer, {
    setDeleteFailureInflection,
    setInflectionForEdit,
} from "../redux/slices/inflectionCrudSlice";
import rootsReducer, { clearForConfirmRootsPagesMemo, clearMemo, clearRoot } from "../redux/slices/rootsSlice";
import type BasesAndFreeMorphemes from "./BasesAndFreeMorphemes";
import type { BaseLinkElement } from "./BaseLink";
import { morphemeRangeTables } from "../testUtils/morphemeRangeTables";
import InflectionEdit from "./InflectionEdit";
import type Paradigm from "./Paradigm";
import type { InflectionData } from "./TypesAndSchemas/InflectionDataTypeAndSchema";

const mocks = vi.hoisted(() => ({
    checkLoadLookupTables: vi.fn(),
    checkLoadMdTables: vi.fn(),
    clearTables: vi.fn(),
    clearRootsByInflection: vi.fn(),
    getOneInflectionById: vi.fn(),
    checkLoadRootsByInflectionId: vi.fn(),
    // the server accepts the save unless a test says otherwise
    createOrUpdateInflection: vi.fn((...args: unknown[]) => (args[3] as () => void)()),
    deleteInflection: vi.fn((...args: unknown[]) => (args[args.length - 1] as () => void)()),
    confirmRejectInflection: vi.fn((...args: unknown[]) => (args[args.length - 1] as () => void)()),
    clearConfirmRejectFailure: vi.fn(),
    // what the hooks report; every test starts with the defaults set in beforeEach
    status: {
        loadingInflection: false,
        verbRowParadigmsLoading: false,
        verbRowParadigms: undefined as { [key: number]: number[] } | undefined,
        deleteFailure: false,
        confirmRejectFailure: false,
    },
    // the props the page gave the replaced child components last
    children: { bases: undefined as unknown, paradigm: undefined as unknown },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadLookupTables", () => ({
    useCheckLoadLookupTables: () => [mocks.checkLoadLookupTables, false],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("./derivationCrudHooks/useClearRootsByInflection", () => ({
    useClearRootsByInflection: () => [mocks.clearRootsByInflection],
}));
vi.mock("../redux/api/modelDataApi", () => ({
    useGetVerbRowParadigmsByVerbTypesQuery: () => ({
        data: mocks.status.verbRowParadigms,
        isLoading: mocks.status.verbRowParadigmsLoading,
    }),
}));
vi.mock("../redux/api/inflectionCrudApi", () => ({
    useLazyGetOneInflectionByIdQuery: () => [
        mocks.getOneInflectionById,
        { isLoading: mocks.status.loadingInflection },
    ],
}));
vi.mock("./derivationCrudHooks/useCheckLoadRootsByInflectionId", () => ({
    useCheckLoadRootsByInflectionId: () => [mocks.checkLoadRootsByInflectionId],
}));
vi.mock("./derivationCrudHooks/useCreateOrUpdateInflection", () => ({
    useCreateOrUpdateInflection: () => [mocks.createOrUpdateInflection, false],
}));
vi.mock("./derivationCrudHooks/useDeleteInflection", () => ({
    useDeleteInflection: () => [mocks.deleteInflection, false, mocks.status.deleteFailure],
}));
vi.mock("./derivationCrudHooks/useConfirmRejectInflection", () => ({
    useConfirmRejectInflection: () => [
        mocks.confirmRejectInflection,
        false,
        mocks.status.confirmRejectFailure,
        mocks.clearConfirmRejectFailure,
    ],
}));
// The child components are replaced: the tests read the props the page gives them and call their callbacks
vi.mock("./BasesAndFreeMorphemes", () => ({
    default: (props: unknown) => {
        mocks.children.bases = props;
        return <div>ფუძეების რედაქტორი</div>;
    },
}));
vi.mock("./Paradigm", () => ({
    default: (props: unknown) => {
        mocks.children.paradigm = props;
        return <div>პარადიგმა</div>;
    },
}));

type BasesProps = ComponentProps<typeof BasesAndFreeMorphemes>;
type ParadigmProps = ComponentProps<typeof Paradigm>;

const basesProps = () => mocks.children.bases as BasesProps;

// --- the model ---------------------------------------------------------------------------------------------------

const classifiers = [
    { clfId: 14, clfKey: "kegli", clfName: "ქეგლი" },
    { clfId: 4, clfKey: "arch", clfName: "არქაიზმი" },
];

const morphemeGroups: MorphemeGroup[] = [
    { mogId: 2, mogName: "სახელი", mogAutoPhonetics: false },
    { mogId: 3, mogName: "ზმნა", mogAutoPhonetics: false },
];

function inflectionType(iftId: number, iftKey: string, iftName: string, morphemeGroupId: number): InflectionType {
    return {
        iftId,
        iftKey,
        iftName,
        morphemeGroupId,
        iftFileName: `file${iftId}`,
        iftSometimesAttachedParticleMorphemeRangeId: 0,
    };
}

// type 7 points to a morpheme group that does not exist; type 8 has no block with the necessary base
const inflectionTypes = [
    inflectionType(1, "noun", "სახელი", 2),
    inflectionType(2, "verb", "ზმნა", 3),
    inflectionType(7, "noun", "უცნობი ჯგუფი", 77),
    inflectionType(8, "noun", "ბლოკის გარეშე", 2),
];

// block 11 of type 1 does not contain the necessary base, so its range 24 is not used
const inflectionBlocks: InflectionBlock[] = [
    { inbKey: "noun", inbId: 10, inflectionTypeId: 1, inbContainsNecessaryBase: true },
    { inbKey: "nounExtra", inbId: 11, inflectionTypeId: 1, inbContainsNecessaryBase: false },
    { inbKey: "verb", inbId: 20, inflectionTypeId: 2, inbContainsNecessaryBase: true },
    { inbKey: "noGroup", inbId: 70, inflectionTypeId: 7, inbContainsNecessaryBase: true },
    { inbKey: "type8", inbId: 80, inflectionTypeId: 8, inbContainsNecessaryBase: false },
];

function range(
    mrId: number,
    morphemeGroupId: number,
    mrPosition: number,
    kind: { base?: number; selectable?: boolean }
): MorphemeRange {
    return {
        mrId,
        mrKey: `range${mrId}`,
        morphemeRangeNameId: mrId,
        mrName: `რანგი ${mrId}`,
        morphemeGroupId,
        mrPosition,
        mrBaseNom: kind.base ?? null,
        mrBaseRequired: kind.base !== undefined,
        mrSelectable: false,
        mrInflectionSelectable: kind.selectable ?? false,
        mrVerbCompositionSelectable: false,
        minNom: 0,
        maxNom: 0,
    };
}

const morphemeRanges = [
    range(22, 2, 2, { selectable: true }), // the ending
    range(21, 2, 1, { base: 1 }), // the base
    range(23, 2, 3, {}), // neither a base nor selectable
    range(24, 2, 4, { selectable: true }), // in block 11 only
    range(31, 3, 1, { base: 1 }),
    range(32, 3, 2, { selectable: true }),
];

const rangesByInflectionBlocks: MorphemeRangeByInflectionBlock[] = [
    ...[21, 22, 23].map((morphemeRangeId) => ({ inflectionBlockId: 10, morphemeRangeId })),
    { inflectionBlockId: 11, morphemeRangeId: 24 },
    ...[31, 32].map((morphemeRangeId) => ({ inflectionBlockId: 20, morphemeRangeId })),
];

function morpheme(mrpId: number, morphemeRangeId: number, mrpNom: number): Morpheme {
    return { mrpId, morphemeRangeId, mrpNom, mrpName: `მორფემა ${mrpId}`, mrpMorpheme: `m${mrpId}`, phoneticsTypeId: null };
}

const morphemes = [
    morpheme(210, 21, 1),
    morpheme(220, 22, 0),
    morpheme(221, 22, 1),
    morpheme(222, 22, 2),
    morpheme(240, 24, 1),
    morpheme(310, 31, 1),
    morpheme(320, 32, 0),
    morpheme(321, 32, 1),
];

const phoneticsTypes: ILookup[] = [{ id: 36, name: "ა/ე მონაცვლე" }];

const nounParadigms = [{ npnId: 22, npnKey: "n22", npnName: "ზეთისხილი" }];
const nounPartsOfSpeech = [
    { npsId: 1, npsKey: "Unknown", npsName: "უცნობი" },
    { npsId: 2, npsKey: "Noun", npsName: "არსებითი სახელი" },
];
const verbParadigms = [
    { vpnId: 1, vpnKey: "v1", vpnName: "პირველი" },
    { vpnId: 2, vpnKey: "v2", vpnName: "მეორე" },
];
// verb type 1 has two persons, verb type 2 one; the list is sorted by sortId
const verbTypes = [
    { vtpId: 1, vtpName: "გარდამავალი", vtpVerbPersonsCount: 2, sortId: 2 },
    { vtpId: 2, vtpName: "გარდაუვალი", vtpVerbPersonsCount: 1, sortId: 1 },
];
const verbPluralityTypes = [{ vptId: 1, vptName: "ჩვეულებრივი", sortId: 1 }];
const verbRowFilters = [{ vrfId: 1, vrfName: "ყველა" }];
const personVariabilityTypes = [
    { pvtId: 1, pvtName: "ცვალებადი" },
    { pvtId: 2, pvtName: "უცვლელი" },
];
// the verb paradigms each verb type may have
const verbRowParadigms = { 1: [1], 2: [2] };

const lookups = { PhoneticsTypes: phoneticsTypes };

const tables = {
    Classifiers: classifiers,
    MorphemeGroups: morphemeGroups,
    ...morphemeRangeTables(morphemeRanges),
    MorphemesQuery: morphemes,
    InflectionTypes: inflectionTypes,
    InflectionBlocks: inflectionBlocks,
    MorphemeRangesByInflectionBlocks: rangesByInflectionBlocks,
    NounParadigms: nounParadigms,
    NounPartsOfSpeech: nounPartsOfSpeech,
    VerbParadigms: verbParadigms,
    VerbTypes: verbTypes,
    VerbPluralityTypes: verbPluralityTypes,
    VerbRowFilters: verbRowFilters,
    PersonVariabilityTypes: personVariabilityTypes,
};

const tableNamesForLoad = Object.keys(tables);

const creator = { userName: "merab" };
const confirmer = { userName: "nino", appClaims: ["Edit", "Confirm"] };

// the noun inflection 95355 სჯულ-ი of the derivation 84 of the root 11872, with the ending 221
function existingNoun(changes: Partial<InflectionData["inflection"]> = {}): InflectionData {
    return {
        inflection: {
            infId: 95355,
            inflectionTypeId: 1,
            classifierId: 14,
            infName: "სჯულ-ი",
            lemma: "სჯული",
            infSamples: "სჯული, სჯულის",
            infHomonymIndex: 0,
            recordStatusId: 0,
            infNote: null,
            creator: "merab",
            applier: null,
            ...changes,
        },
        personVariabilityTypeIds: [],
        freeMorphemeIds: [221],
        inflectionPredecessors: [{ baseNom: 1, parentBranchId: 84, phoneticsTypeId: 0, phoneticsChangeId: null }],
        verb: null,
        noun: { nounParadigmId: 22, nounPartOfSpeechId: 2 },
    };
}

// the verb inflection 3100 წერს with two persons
function existingVerb(changes: Partial<InflectionData> = {}): InflectionData {
    return {
        inflection: { ...existingNoun().inflection, infId: 3100, inflectionTypeId: 2, infName: "წერს", infSamples: "" },
        personVariabilityTypeIds: [1, 2],
        freeMorphemeIds: [321],
        inflectionPredecessors: [{ baseNom: 1, parentBranchId: 3001, phoneticsTypeId: null, phoneticsChangeId: null }],
        verb: {
            infId: 3100,
            infName: "წერს",
            verbTypeId: 1,
            verbParadigmId: 1,
            verbPluralityTypeId: 1,
            verbRowFilterId: 1,
        },
        noun: null,
        ...changes,
    };
}

// --- the store and rendering -------------------------------------------------------------------------------------

const rootReducer = combineReducers({
    alertState: alertReducer,
    masterDataState: masterDataReducer,
    userState: userReducer,
    inflectionCrudState: inflectionCrudReducer,
    rootsState: rootsReducer,
});

interface StoreOptions {
    user?: { userName: string; appClaims?: string[] };
    lookups?: { [tableName: string]: ILookup[] };
    tables?: { [tableName: string]: unknown[] };
    mdWorkingOnLoad?: boolean;
    mdWorkingOnLoadingTables?: { [tableName: string]: boolean };
    rootLoading?: boolean;
    inflectionForEdit?: InflectionData;
    alerts?: { [alertKind: string]: Err[] };
}

function createStore(options: StoreOptions) {
    const initial = rootReducer(undefined, { type: "@@test/init" });
    const store = configureStore({
        reducer: rootReducer,
        preloadedState: {
            ...initial,
            alertState: { alert: options.alerts ?? {} },
            userState: {
                ...initial.userState,
                user: options.user ? ({ token: "test-token", appClaims: [], ...options.user } as IAppUser) : null,
            },
            masterDataState: {
                ...initial.masterDataState,
                mdWorkingOnLoad: options.mdWorkingOnLoad ?? false,
                mdWorkingOnLoadingTables: options.mdWorkingOnLoadingTables ?? {},
            },
            inflectionCrudState: { ...initial.inflectionCrudState, inflectionForEdit: options.inflectionForEdit ?? null },
            rootsState: { ...initial.rootsState, rootLoading: options.rootLoading ?? false },
        },
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
    deliver(store, options.lookups ?? {}, options.tables ?? {});
    return store;
}

type Store = ReturnType<typeof createStore>;

function deliver(store: Store, lookupsData: StoreOptions["lookups"] = {}, tablesData: StoreOptions["tables"] = {}) {
    store.dispatch(
        setMultipleLookupTableData({ realyNeedLookupTables: Object.keys(lookupsData), tablesData: lookupsData })
    );
    store.dispatch(setMultipleTableData({ realyNeedTables: Object.keys(tablesData), tablesData }));
}

function loaded(options: StoreOptions = {}): StoreOptions {
    return { user: creator, lookups, tables, ...options };
}

function GoTo({ to }: { to: string }) {
    const navigate = useNavigate();
    return (
        <button type="button" onClick={() => navigate(to)}>
            {`გადასვლა ${to}`}
        </button>
    );
}

// from: the page the editor was opened from, so that "უარი" has somewhere to go back to
function renderEditor(path: string, options: StoreOptions, from?: string) {
    const store = createStore(options);
    const dispatch = vi.spyOn(store, "dispatch");
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={from ? [from, path] : [path]} initialIndex={from ? 1 : 0}>
                <Routes>
                    <Route path="/inflEdit/:infId/:dbrId/:rootId" element={<InflectionEdit />} />
                    <Route path="/inflEdit/:infId" element={<InflectionEdit />} />
                    <Route path="/inflEdit" element={<InflectionEdit />} />
                    <Route path="/root/:rootId" element={<div>ძირის ხე</div>} />
                </Routes>
                <GoTo to="/inflEdit" />
                <GoTo to="/inflEdit/53622/62842/11872" />
            </MemoryRouter>
        </Provider>
    );
    return { store, dispatch };
}

const modelSelect = () => screen.getByLabelText("ფლექსიის მოდელი");
const classifierSelect = () => screen.getByLabelText("კლასიფიკატორი");

function optionsOf(select: HTMLElement) {
    return within(select)
        .getAllByRole("option")
        .map((option) => [option.getAttribute("value"), option.textContent]);
}

function baseLink(itemId: number) {
    return { itemId, searchVal: `ფუძე ${itemId}` } as BaseLinkElement;
}

const noBaseLink = null as unknown as BaseLinkElement;

function lastSaved() {
    return mocks.createOrUpdateInflection.mock.lastCall?.[2] as InflectionData;
}

describe("InflectionEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.assign(mocks.status, {
            loadingInflection: false,
            verbRowParadigmsLoading: false,
            verbRowParadigms,
            deleteFailure: false,
            confirmRejectFailure: false,
        });
        mocks.children.bases = undefined;
        mocks.children.paradigm = undefined;
    });

    describe("loading", () => {
        it("asks once for the lookups and the tables it needs", () => {
            const { store } = renderEditor("/inflEdit", { user: creator });
            act(() => deliver(store, lookups, tables));

            expect(mocks.checkLoadLookupTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadLookupTables).toHaveBeenCalledWith(["PhoneticsTypes"]);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(tableNamesForLoad);
        });

        it.each<[string, StoreOptions, Partial<typeof mocks.status>]>([
            ["all master data is", { mdWorkingOnLoad: true }, {}],
            ["one of the tables is", { mdWorkingOnLoadingTables: { VerbTypes: false, MorphemesQuery: true } }, {}],
            ["the roots are", { rootLoading: true }, {}],
            ["the inflection is", {}, { loadingInflection: true }],
            ["the verb paradigms of the verb types are", {}, { verbRowParadigmsLoading: true }],
        ])("waits while %s loading", (_, options, status) => {
            Object.assign(mocks.status, status);
            renderEditor("/inflEdit", loaded(options));

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
            expect(screen.queryByLabelText("ფლექსიის მოდელი")).not.toBeInTheDocument();
        });

        it("shows the load errors instead of the editor", () => {
            const { store } = renderEditor("/inflEdit", loaded());

            act(() => {
                store.dispatch(setAlertApiLoadError([{ errorCode: "TableNotFound", errorMessage: "ცხრილი ვერ ჩაიტვირთა" }]));
            });

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
            expect(screen.getByText("ცხრილი ვერ ჩაიტვირთა")).toBeInTheDocument();
            expect(screen.queryByLabelText("ფლექსიის მოდელი")).not.toBeInTheDocument();
        });

        it.each([...Object.keys(lookups), ...Object.keys(tables)])(
            "reports a loading problem while %s is missing",
            (tableName) => {
                const withoutTable = <T extends object>(repo: T) =>
                    Object.fromEntries(Object.entries(repo).filter(([name]) => name !== tableName));
                renderEditor("/inflEdit", loaded({ lookups: withoutTable(lookups), tables: withoutTable(tables) }));

                expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
                expect(screen.queryByLabelText("ფლექსიის მოდელი")).not.toBeInTheDocument();
            }
        );

        it("reports a loading problem while the verb paradigms of the verb types are missing", () => {
            mocks.status.verbRowParadigms = undefined;
            renderEditor("/inflEdit", loaded());

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });
    });

    describe("a new inflection", () => {
        it("shows an empty inflection editor", () => {
            renderEditor("/inflEdit", loaded());

            expect(screen.getByRole("heading", { name: "იქმნება ახალი ფლექსია" })).toBeInTheDocument();
            expect(screen.getByLabelText("შედეგი")).toHaveValue("");
            expect(screen.getByLabelText("ლემა")).toHaveValue("");
            expect(modelSelect()).toHaveValue("0");
            expect(classifierSelect()).toHaveValue("0");
            expect(screen.queryByText("ფუძეების რედაქტორი")).not.toBeInTheDocument();
            expect(screen.queryByText("პარადიგმა")).not.toBeInTheDocument();
            expect(mocks.getOneInflectionById).not.toHaveBeenCalled();
            expect(mocks.checkLoadRootsByInflectionId).not.toHaveBeenCalled();
        });

        it.each([
            ["a user", creator],
            ["a confirmer", confirmer],
        ])("offers %s neither deleting nor confirming", (_, user) => {
            renderEditor("/inflEdit", loaded({ user }));

            expect(screen.queryByRole("heading", { name: "ფლექსიის რედაქტორი" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ ფლექსიის წაშლა" })).not.toBeInTheDocument();
            expect(screen.queryByLabelText("სტატუსი")).not.toBeInTheDocument();
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeInTheDocument();
        });

        it("lists the inflection models by name", () => {
            renderEditor("/inflEdit", loaded());

            expect(optionsOf(modelSelect())).toEqual([
                ["0", "აირჩიე ფლექსიის მოდელი"],
                ["8", "ბლოკის გარეშე"],
                ["2", "ზმნა"],
                ["1", "სახელი"],
                ["7", "უცნობი ჯგუფი"],
            ]);
        });

        it("cannot be created before an inflection model is chosen", () => {
            renderEditor("/inflEdit", loaded());

            expect(screen.getByText("ფლექსიის ტიპი არჩეული უნდა იყოს")).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
        });

        it("stays on the page and does not send a form that has errors", () => {
            renderEditor("/inflEdit", loaded());
            const form = modelSelect().closest("form") as HTMLFormElement;
            const submit = createEvent.submit(form);

            fireEvent(form, submit);

            expect(submit.defaultPrevented).toBe(true);
            expect(mocks.createOrUpdateInflection).not.toHaveBeenCalled();
            expect(mocks.clearTables).not.toHaveBeenCalled();
        });

        it("shows the noun parameters and the ranges of a noun model", async () => {
            renderEditor("/inflEdit", loaded());

            await userEvent.setup().selectOptions(modelSelect(), "1");

            expect(modelSelect()).toHaveValue("1");
            expect(optionsOf(screen.getByLabelText("სახელის პარადიგმა"))).toEqual([
                ["0", "აირჩიე სახელის პარადიგმა"],
                ["22", "ზეთისხილი"],
            ]);
            expect(optionsOf(screen.getByLabelText("მეტყველების ნაწილი"))).toEqual([
                ["0", "აირჩიე მეტყველების ნაწილი"],
                ["2", "არსებითი სახელი"],
                ["1", "უცნობი"],
            ]);
            expect(screen.queryByLabelText("ზმნის ტიპი")).not.toBeInTheDocument();
            const bases = basesProps();
            expect(bases.ranges.map((r) => [r.mrId, r.minNom, r.maxNom])).toEqual([
                [21, 1, 1],
                [22, 0, 2],
            ]);
            // an empty slot gets the morpheme of its least number: the base 210 and the ending 220 without a number
            expect(bases.morphemes).toEqual([210, 220]);
            expect(bases.forInflection).toBe(true);
            expect(bases.selectPhoneticsType).toBe(true);
            expect(bases.morphemesQuery).toEqual(morphemes);
            expect(bases.phoneticsTypes).toEqual(phoneticsTypes);
            expect(bases.predecessors).toEqual([]);
            expect(screen.queryByText("ფლექსიის ტიპი არჩეული უნდა იყოს")).not.toBeInTheDocument();
            await userEvent.setup().selectOptions(screen.getByLabelText("მეტყველების ნაწილი"), "2");
            expect(screen.getByText("სახელის პარადიგმა არჩეული უნდა იყოს")).toBeInTheDocument();
        });

        it("shows the verb parameters of a verb model", async () => {
            const user = userEvent.setup();
            renderEditor("/inflEdit", loaded());

            await user.selectOptions(modelSelect(), "2");

            expect(screen.queryByLabelText("სახელის პარადიგმა")).not.toBeInTheDocument();
            expect(optionsOf(screen.getByLabelText("ზმნის ტიპი"))).toEqual([
                ["0", "აირჩიე ზმნის ტიპი"],
                ["2", "გარდაუვალი"],
                ["1", "გარდამავალი"],
            ]);
            expect(optionsOf(screen.getByLabelText("ზმნის პარადიგმა"))).toEqual([["0", "აირჩიე ზმნის პარადიგმა"]]);
            expect(screen.getByLabelText("ზმნის მრავლობითობის ტიპი")).toHaveValue("0");
            expect(screen.getByLabelText("ზმნის მწკრივების ფილტრი")).toHaveValue("0");
            expect(screen.queryByText("პირების ცვალებადობა")).not.toBeInTheDocument();
            expect(basesProps().ranges.map((r) => r.mrId)).toEqual([31, 32]);
        });

        it("offers the verb paradigms and the persons of the chosen verb type", async () => {
            const user = userEvent.setup();
            renderEditor("/inflEdit", loaded());
            await user.selectOptions(modelSelect(), "2");

            await user.selectOptions(screen.getByLabelText("ზმნის ტიპი"), "1");

            expect(optionsOf(screen.getByLabelText("ზმნის პარადიგმა"))).toEqual([
                ["0", "აირჩიე ზმნის პარადიგმა"],
                ["1", "v1 პირველი"],
            ]);
            expect(screen.getByText("პირების ცვალებადობა")).toBeInTheDocument();
            expect(screen.getByLabelText("აქტანტი 1")).toHaveValue("0");
            expect(screen.getByLabelText("აქტანტი 2")).toHaveValue("0");

            await user.selectOptions(screen.getByLabelText("ზმნის ტიპი"), "2");

            expect(optionsOf(screen.getByLabelText("ზმნის პარადიგმა"))).toEqual([
                ["0", "აირჩიე ზმნის პარადიგმა"],
                ["2", "v2 მეორე"],
            ]);
            expect(screen.getByLabelText("აქტანტი 1")).toBeInTheDocument();
            expect(screen.queryByLabelText("აქტანტი 2")).not.toBeInTheDocument();
        });

        it("offers no verb paradigms for a verb type that has none listed", async () => {
            mocks.status.verbRowParadigms = { 1: [1] };
            const user = userEvent.setup();
            renderEditor("/inflEdit", loaded());
            await user.selectOptions(modelSelect(), "2");

            await user.selectOptions(screen.getByLabelText("ზმნის ტიპი"), "2");

            expect(optionsOf(screen.getByLabelText("ზმნის პარადიგმა"))).toEqual([["0", "აირჩიე ზმნის პარადიგმა"]]);
            expect(screen.getByLabelText("აქტანტი 1")).toBeInTheDocument();
        });

        it("drops the verb parameters when a noun model is chosen instead", async () => {
            const user = userEvent.setup();
            renderEditor("/inflEdit", loaded());
            await user.selectOptions(modelSelect(), "2");
            await user.selectOptions(screen.getByLabelText("ზმნის ტიპი"), "1");

            await user.selectOptions(modelSelect(), "1");

            expect(screen.queryByLabelText("ზმნის ტიპი")).not.toBeInTheDocument();
            expect(screen.queryByText("პირების ცვალებადობა")).not.toBeInTheDocument();
            expect(screen.getByLabelText("სახელის პარადიგმა")).toHaveValue("0");
            expect(basesProps().ranges.map((r) => r.mrId)).toEqual([21, 22]);
        });

        it("ignores choosing no model", async () => {
            const user = userEvent.setup();
            renderEditor("/inflEdit", loaded());
            await user.selectOptions(modelSelect(), "1");

            await user.selectOptions(modelSelect(), "0");

            expect(modelSelect()).toHaveValue("1");
        });

        it.each([
            ["7", "MorphemeGroupNotFound", "მორფემების ჯგუფი ვერ მოიძებნა"],
            ["8", "TheFlexBlockCouldNotBeFound", "ფლექსიის ბლოკი ვერ მოიძებნა"],
        ])("reports that model %s cannot be used", async (iftId, errorCode, errorMessage) => {
            const { store } = renderEditor("/inflEdit", loaded());

            await userEvent.setup().selectOptions(modelSelect(), iftId);

            expect(screen.getByText(errorMessage)).toBeInTheDocument();
            expect(store.getState().alertState.alert.ClientRunTime).toEqual([{ errorCode, errorMessage }]);
            expect(modelSelect()).toHaveValue("0");
            expect(screen.queryByText("ფუძეების რედაქტორი")).not.toBeInTheDocument();
        });

        it("puts the chosen morphemes into a new list", async () => {
            renderEditor("/inflEdit", loaded());
            await userEvent.setup().selectOptions(modelSelect(), "1");
            const before = basesProps().morphemes;

            act(() => basesProps().onMorphemeChange(1, 222));

            expect(basesProps().morphemes).toEqual([210, 222]);
            expect(before).toEqual([210, 220]);
        });

        it("counts as free morphemes only the chosen non-base morphemes that have a number", async () => {
            const user = userEvent.setup();
            renderEditor("/inflEdit", loaded());
            await user.selectOptions(modelSelect(), "1");
            await user.selectOptions(screen.getByLabelText("სახელის პარადიგმა"), "22");
            await user.selectOptions(screen.getByLabelText("მეტყველების ნაწილი"), "2");
            const save = screen.getByRole("button", { name: "შექმნა" });

            act(() => basesProps().onMorphemeChange(1, 221));
            await user.click(save);
            expect(lastSaved().freeMorphemeIds).toEqual([221]);

            act(() => basesProps().onMorphemeChange(1, 220));
            await user.click(save);
            expect(lastSaved().freeMorphemeIds).toEqual([]);
            expect(basesProps().morphemes).toEqual([210, 220]);

            act(() => basesProps().onMorphemeChange(0, 210));
            await user.click(save);
            expect(lastSaved().freeMorphemeIds).toEqual([]);
        });

        it("creates the inflection with the chosen classifier, model and morphemes", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/inflEdit", loaded());

            await user.selectOptions(classifierSelect(), "14");
            await user.selectOptions(modelSelect(), "1");
            await user.selectOptions(screen.getByLabelText("სახელის პარადიგმა"), "22");
            // a new noun cannot be saved until its part of speech is chosen
            expect(screen.getByText("მეტყველების ნაწილი არჩეული უნდა იყოს")).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
            await user.selectOptions(screen.getByLabelText("მეტყველების ნაწილი"), "2");
            act(() => basesProps().onMorphemeChange(1, 222));
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createOrUpdateInflection).toHaveBeenCalledWith(0, 0, {
                inflection: {
                    infId: 0,
                    inflectionTypeId: 1,
                    classifierId: 14,
                    infName: "",
                    lemma: "",
                    infSamples: "",
                    infHomonymIndex: 0,
                    recordStatusId: 0,
                    infNote: "",
                    creator: "",
                },
                personVariabilityTypeIds: [],
                freeMorphemeIds: [222],
                inflectionPredecessors: [],
                verb: null,
                noun: { nounParadigmId: 22, nounPartOfSpeechId: 2 },
            }, expect.any(Function));
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(mocks.clearRootsByInflection).not.toHaveBeenCalled();
            expect(dispatch).toHaveBeenCalledWith(clearMemo());
            expect(dispatch).toHaveBeenCalledWith(clearForConfirmRootsPagesMemo());
            expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: clearRoot.type }));
        });

        it("creates a verb inflection with its persons", async () => {
            const user = userEvent.setup();
            renderEditor("/inflEdit", loaded());
            await user.selectOptions(modelSelect(), "2");
            await user.selectOptions(screen.getByLabelText("ზმნის ტიპი"), "1");
            await user.selectOptions(screen.getByLabelText("ზმნის პარადიგმა"), "1");
            await user.selectOptions(screen.getByLabelText("ზმნის მრავლობითობის ტიპი"), "1");
            await user.selectOptions(screen.getByLabelText("ზმნის მწკრივების ფილტრი"), "1");
            const save = screen.getByRole("button", { name: "შექმნა" });
            expect(screen.getByText("გამოყოფილ უჯრაში პირცვალებადობა არჩეული უნდა იყოს")).toBeInTheDocument();
            expect(save).toBeDisabled();

            await user.selectOptions(screen.getByLabelText("აქტანტი 1"), "2");
            await user.selectOptions(screen.getByLabelText("აქტანტი 2"), "1");
            await user.click(save);

            expect(lastSaved().verb).toEqual({
                infId: 0,
                infName: "",
                verbTypeId: 1,
                verbParadigmId: 1,
                verbPluralityTypeId: 1,
                verbRowFilterId: 1,
            });
            expect(lastSaved().noun).toBeNull();
            expect(lastSaved().personVariabilityTypeIds).toEqual([2, 1]);
        });

        it("adds, changes and removes the predecessors of the bases", async () => {
            renderEditor("/inflEdit", loaded());
            await userEvent.setup().selectOptions(modelSelect(), "1");

            act(() => basesProps().onPredecessorChange(1, baseLink(84)));
            expect(basesProps().predecessors).toEqual([{ baseNom: 1, parentBranchId: 84, phoneticsTypeId: null }]);

            act(() => basesProps().onPredecessorChange(1, baseLink(80)));
            act(() => basesProps().onPredecessorChange(2, baseLink(700)));
            expect(basesProps().predecessors).toEqual([
                { baseNom: 1, parentBranchId: 80, phoneticsTypeId: null },
                { baseNom: 2, parentBranchId: 700, phoneticsTypeId: null },
            ]);

            act(() => basesProps().onPredecessorChange(1, noBaseLink));
            expect(basesProps().predecessors).toEqual([{ baseNom: 2, parentBranchId: 700, phoneticsTypeId: null }]);

            act(() => basesProps().onPredecessorChange(1, noBaseLink));
            expect(basesProps().predecessors).toEqual([{ baseNom: 2, parentBranchId: 700, phoneticsTypeId: null }]);
        });

        it("sets the phonetics type of an existing predecessor only and saves 0 as null", async () => {
            const user = userEvent.setup();
            renderEditor("/inflEdit", loaded());
            await user.selectOptions(modelSelect(), "1");
            await user.selectOptions(screen.getByLabelText("სახელის პარადიგმა"), "22");
            await user.selectOptions(screen.getByLabelText("მეტყველების ნაწილი"), "2");
            act(() => basesProps().onPredecessorChange(1, baseLink(84)));
            act(() => basesProps().onPredecessorChange(2, baseLink(700)));

            act(() => basesProps().onPredecessorPhoneticsTypeChange(1, 0));
            act(() => basesProps().onPredecessorPhoneticsTypeChange(2, 36));
            act(() => basesProps().onPredecessorPhoneticsTypeChange(3, 36));
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(lastSaved().inflectionPredecessors).toEqual([
                { baseNom: 1, parentBranchId: 84, phoneticsTypeId: null },
                { baseNom: 2, parentBranchId: 700, phoneticsTypeId: 36 },
            ]);
        });

        it("goes back and clears the messages on 'უარი'", async () => {
            const user = userEvent.setup();
            const { store } = renderEditor("/inflEdit", loaded(), "/root/11872");
            await user.selectOptions(modelSelect(), "7");

            await user.click(screen.getByRole("button", { name: "უარი" }));

            expect(screen.getByText("ძირის ხე")).toBeInTheDocument();
            expect(store.getState().alertState.alert).toEqual({});
        });

        it("ignores an inflection left from an earlier edit", () => {
            renderEditor("/inflEdit", loaded({ inflectionForEdit: existingNoun() }));

            expect(modelSelect()).toHaveValue("0");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("");
        });
    });

    describe("an existing inflection", () => {
        it("loads the inflection and its roots by the address", () => {
            renderEditor("/inflEdit/95355/84/11872", loaded({ inflectionForEdit: existingNoun() }));

            expect(mocks.getOneInflectionById).toHaveBeenCalledTimes(1);
            expect(mocks.getOneInflectionById).toHaveBeenCalledWith(95355);
            expect(mocks.checkLoadRootsByInflectionId).toHaveBeenCalledWith(95355);
        });

        it("shows the loaded noun inflection with its paradigm", () => {
            renderEditor("/inflEdit/95355/84/11872", loaded({ inflectionForEdit: existingNoun() }));

            expect(screen.getByRole("heading", { name: "ფლექსიის რედაქტორი" })).toBeInTheDocument();
            expect(screen.getByLabelText("შედეგი")).toHaveValue("სჯულ-ი (სჯული, სჯულის)");
            expect(screen.getByLabelText("ლემა")).toHaveValue("სჯული");
            expect(classifierSelect()).toHaveValue("14");
            expect(modelSelect()).toHaveValue("1");
            expect(screen.getByLabelText("სახელის პარადიგმა")).toHaveValue("22");
            expect(screen.getByLabelText("მეტყველების ნაწილი")).toHaveValue("2");
            expect(basesProps().morphemes).toEqual([210, 221]);
            expect(basesProps().predecessors).toEqual(existingNoun().inflectionPredecessors);
            expect(mocks.children.paradigm as ParadigmProps).toEqual({ InflectionIdentifier: 95355 });
            expect(screen.getByRole("button", { name: "შენახვა" })).toBeEnabled();
        });

        it("shows the loaded verb inflection with its persons", () => {
            renderEditor("/inflEdit/3100", loaded({ inflectionForEdit: existingVerb() }));

            expect(modelSelect()).toHaveValue("2");
            expect(screen.getByLabelText("ზმნის ტიპი")).toHaveValue("1");
            expect(screen.getByLabelText("ზმნის პარადიგმა")).toHaveValue("1");
            expect(screen.getByLabelText("აქტანტი 1")).toHaveValue("1");
            expect(screen.getByLabelText("აქტანტი 2")).toHaveValue("2");
            expect(basesProps().morphemes).toEqual([310, 321]);
        });

        it("fits the persons of a loaded verb inflection to its verb type", () => {
            renderEditor(
                "/inflEdit/3100",
                loaded({ inflectionForEdit: existingVerb({ personVariabilityTypeIds: [9] }) })
            );

            expect(screen.getByLabelText("აქტანტი 1")).toHaveValue("0");
            expect(screen.getByLabelText("აქტანტი 2")).toHaveValue("0");
        });

        // the page breaks on a verb type that has no entry in the verb paradigms of the verb types, so 99 gets an empty one
        it("reports a loaded verb inflection whose verb type is not found", () => {
            mocks.status.verbRowParadigms = { ...verbRowParadigms, 99: [] };
            const verb = { ...existingVerb().verb, verbTypeId: 99 } as InflectionData["verb"];
            renderEditor("/inflEdit/3100", loaded({ inflectionForEdit: existingVerb({ verb }) }));

            expect(screen.getByText("ზმნის ტიპი ვერ მოიძებნა")).toBeInTheDocument();
            expect(modelSelect()).toHaveValue("2");
        });

        it("reports a loaded inflection whose model is not found", () => {
            renderEditor(
                "/inflEdit/95355/84/11872",
                loaded({ inflectionForEdit: existingNoun({ inflectionTypeId: 99 }) })
            );

            expect(screen.getByText("ფლექსიის ტიპი ვერ მოიძებნა")).toBeInTheDocument();
            expect(basesProps().ranges).toEqual([]);
            expect(basesProps().morphemes).toEqual([]);
        });

        it("shows the loaded inflection once its tables arrive", () => {
            const { store } = renderEditor("/inflEdit/95355/84/11872", {
                user: creator,
                inflectionForEdit: existingNoun(),
            });
            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();

            act(() => deliver(store, lookups, tables));

            expect(modelSelect()).toHaveValue("1");
            expect(basesProps().morphemes).toEqual([210, 221]);
        });

        it("ignores an inflection of another id until its own arrives", () => {
            const { store } = renderEditor(
                "/inflEdit/95355/84/11872",
                loaded({ inflectionForEdit: existingNoun({ infId: 53622, infName: "თვითსჯულ-ი" }) })
            );
            expect(modelSelect()).toHaveValue("0");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("");

            act(() => {
                store.dispatch(setInflectionForEdit(existingNoun()));
            });

            expect(modelSelect()).toHaveValue("1");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("სჯულ-ი (სჯული, სჯულის)");
        });

        it("keeps what was typed and shows the error when the server refuses the save", async () => {
            const user = userEvent.setup();
            mocks.createOrUpdateInflection.mockImplementationOnce(() => {});
            const { store } = renderEditor("/inflEdit/95355/84/11872", loaded({ inflectionForEdit: existingNoun() }));

            await user.type(screen.getByLabelText("შენიშვნა"), "ახალი");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));
            act(() => {
                store.dispatch(setAlertApiMutationError([{ errorCode: "x", errorMessage: "შენახვა ვერ მოხერხდა" }]));
            });

            expect(mocks.createOrUpdateInflection).toHaveBeenCalledTimes(1);
            expect(mocks.clearTables).not.toHaveBeenCalled();
            expect(mocks.clearRootsByInflection).not.toHaveBeenCalled();
            expect(screen.getByText("შენახვა ვერ მოხერხდა")).toBeInTheDocument();
            expect((screen.getByLabelText("შენიშვნა") as HTMLInputElement).value).toMatch(/ახალი$/);
        });

        it("saves the changes with the ids of the derivation and the root", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/inflEdit/95355/84/11872", loaded({ inflectionForEdit: existingNoun() }));

            act(() => basesProps().onMorphemeChange(1, 222));
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.createOrUpdateInflection).toHaveBeenCalledWith(84, 11872, {
                ...existingNoun(),
                freeMorphemeIds: [222],
                inflectionPredecessors: [{ baseNom: 1, parentBranchId: 84, phoneticsTypeId: null, phoneticsChangeId: null }],
            }, expect.any(Function));
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(mocks.clearRootsByInflection).toHaveBeenCalledWith(95355);
            expect(dispatch).toHaveBeenCalledWith(clearRoot(11872));
        });

        it("clears the messages when it opens an inflection", () => {
            const { store, dispatch } = renderEditor(
                "/inflEdit/95355/84/11872",
                loaded({
                    inflectionForEdit: existingNoun(),
                    alerts: { ClientRunTime: [{ errorCode: "Old", errorMessage: "ძველი შეცდომა" }] },
                })
            );

            expect(dispatch).toHaveBeenCalledWith(clearAllAlerts());
            expect(store.getState().alertState.alert).toEqual({});
            expect(screen.queryByText("ძველი შეცდომა")).not.toBeInTheDocument();
        });

        it("starts an empty form when the address moves to a new inflection", async () => {
            renderEditor("/inflEdit/95355/84/11872", loaded({ user: confirmer, inflectionForEdit: existingNoun() }));
            expect(modelSelect()).toHaveValue("1");

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /inflEdit" }));

            expect(screen.getByRole("heading", { name: "იქმნება ახალი ფლექსია" })).toBeInTheDocument();
            expect(modelSelect()).toHaveValue("0");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("");
            expect(screen.queryByLabelText("სტატუსი")).not.toBeInTheDocument();
            expect(screen.queryByText("პარადიგმა")).not.toBeInTheDocument();
        });

        it("loads the other inflection when the address moves to it", async () => {
            renderEditor("/inflEdit/95355/84/11872", loaded({ inflectionForEdit: existingNoun() }));

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /inflEdit/53622/62842/11872" }));

            expect(mocks.getOneInflectionById).toHaveBeenCalledTimes(2);
            expect(mocks.getOneInflectionById).toHaveBeenLastCalledWith(53622);
            expect(mocks.checkLoadRootsByInflectionId).toHaveBeenLastCalledWith(53622);
            expect(mocks.children.paradigm as ParadigmProps).toEqual({ InflectionIdentifier: 53622 });
        });
    });

    describe("rights", () => {
        it("lets the creator of a new-status inflection save and delete it", () => {
            renderEditor("/inflEdit/95355/84/11872", loaded({ inflectionForEdit: existingNoun() }));

            expect(screen.getByRole("button", { name: "შენახვა" })).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "ამ ფლექსიის წაშლა" })).toBeInTheDocument();
        });

        it("does not let somebody else change a new-status inflection", () => {
            renderEditor(
                "/inflEdit/95355/84/11872",
                loaded({ user: { userName: "nino" }, inflectionForEdit: existingNoun() })
            );

            expect(screen.queryByRole("button", { name: "შენახვა" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ ფლექსიის წაშლა" })).not.toBeInTheDocument();
        });

        it("lets a confirmer change a confirmed inflection", () => {
            renderEditor(
                "/inflEdit/95355/84/11872",
                loaded({ user: confirmer, inflectionForEdit: existingNoun({ recordStatusId: 2 }) })
            );

            expect(screen.getByRole("button", { name: "შენახვა" })).toBeInTheDocument();
        });

        it("does not let a logged-out user create an inflection", () => {
            renderEditor("/inflEdit", loaded({ user: undefined }));

            expect(modelSelect()).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "შექმნა" })).not.toBeInTheDocument();
        });
    });

    describe("deleting", () => {
        it("deletes the inflection after the question and clears the cached data", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/inflEdit/95355/84/11872", loaded({ inflectionForEdit: existingNoun() }));

            await user.click(screen.getByRole("button", { name: "ამ ფლექსიის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(
                within(dialog).getByText('დარწმუნებული ხართ, რომ გსურთ წაშალოთ ფლექსია "სჯულ-ი (სჯული, სჯულის)"')
            ).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deleteInflection).toHaveBeenCalledWith(95355, 84, 11872, expect.any(Function));
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(mocks.clearRootsByInflection).toHaveBeenCalledWith(95355);
            expect(dispatch).toHaveBeenCalledWith(clearRoot(11872));
            expect(dispatch).toHaveBeenCalledWith(clearMemo());
        });

        it("reports a failed deletion and lets it be dismissed", async () => {
            mocks.status.deleteFailure = true;
            const { dispatch } = renderEditor("/inflEdit/95355/84/11872", loaded({ inflectionForEdit: existingNoun() }));

            const dialog = await screen.findByRole("dialog");
            expect(within(dialog).getByText("ფლექსიის წაშლისას მოხდა შეცდომა, წაშლა ვერ მოხერხდა")).toBeInTheDocument();
            await userEvent.setup().click(within(dialog).getByRole("button", { name: "კარგი" }));

            expect(dispatch).toHaveBeenCalledWith(setDeleteFailureInflection(false));
        });
    });

    describe("confirming", () => {
        it("shows the status of the inflection to a confirmer", () => {
            renderEditor("/inflEdit/95355/84/11872", loaded({ user: confirmer, inflectionForEdit: existingNoun() }));

            expect(screen.getByLabelText("სტატუსი")).toHaveValue("ახალი");
            expect(screen.getByLabelText("შემქმნელი")).toHaveValue("merab");
        });

        it.each<[string, boolean, boolean]>([
            ["დადასტურება", true, false],
            ["უარყოფა", false, false],
            ["მთლიანი დადასტურება", true, true],
            ["მთლიანი უარყოფა", false, true],
        ])("sends '%s' after the question and clears the cached data", async (button, confirm, withAll) => {
            const user = userEvent.setup();
            renderEditor("/inflEdit/95355/84/11872", loaded({ user: confirmer, inflectionForEdit: existingNoun() }));

            await user.click(screen.getByRole("button", { name: button }));
            const dialog = await screen.findByRole("dialog");
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.confirmRejectInflection).toHaveBeenCalledWith(95355, 84, 11872, confirm, withAll, expect.any(Function));
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(mocks.clearRootsByInflection).toHaveBeenCalledWith(95355);
        });

        it("hides the confirmation from users without the confirm right", () => {
            renderEditor(
                "/inflEdit/95355/84/11872",
                loaded({ user: { userName: "merab", appClaims: ["Edit"] }, inflectionForEdit: existingNoun() })
            );

            expect(screen.queryByLabelText("სტატუსი")).not.toBeInTheDocument();
        });

        it("reports a failed confirmation and lets it be dismissed", async () => {
            mocks.status.confirmRejectFailure = true;
            renderEditor("/inflEdit/95355/84/11872", loaded({ user: confirmer, inflectionForEdit: existingNoun() }));

            const dialog = await screen.findByRole("dialog");
            expect(
                within(dialog).getByText("ცვლილებების დადასტურებისას მოხდა შეცდომა, დადასტურება ვერ მოხერხდა")
            ).toBeInTheDocument();
            await userEvent.setup().click(within(dialog).getByRole("button", { name: "კარგი" }));

            expect(mocks.clearConfirmRejectFailure).toHaveBeenCalled();
        });
    });
});
