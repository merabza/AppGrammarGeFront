//DerivationEdit.test.tsx

import { act, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type MultiCombEditor from "../appcarcass/editorParts/MultiCombEditor";
import { clearAllAlerts, setAlertApiLoadError, setAlertApiMutationError } from "../appcarcass/redux/slices/alertSlice";
import { setMultipleLookupTableData, setMultipleTableData } from "../appcarcass/redux/slices/masterdataSlice";
import type { ILookup } from "../appcarcass/redux/types/masterdataTypes";
import type {
    DerivationFormula,
    DerivationType,
    Morpheme,
    MorphemeGroup,
    MorphemeRange,
    MorphemeRangeByDerivationType,
    PhoneticsChangeQueryModel,
} from "../masterData/mdTypes";
import { setDeleteFailureDerivation, setDerivationBranchForEdit } from "../redux/slices/derivationCrudSlice";
import { setDerivationFormulas } from "../redux/slices/modelDataSlice";
import { clearForConfirmRootsPagesMemo, clearMemo } from "../redux/slices/rootsSlice";
import { createTestStore, type TestStore, type TestStoreOptions } from "../testUtils/testStore";
import type BasesAndFreeMorphemes from "./BasesAndFreeMorphemes";
import type { BaseLinkElement } from "./BaseLink";
import { morphemeRangeTables } from "../testUtils/morphemeRangeTables";
import DerivationEdit from "./DerivationEdit";
import type { DerivationBranchData } from "./TypesAndSchemas/DerivationBranchDataTypeAndSchema";

const mocks = vi.hoisted(() => ({
    checkLoadLookupTables: vi.fn(),
    checkLoadMdTables: vi.fn(),
    checkLoadDerivationFormulas: vi.fn(),
    clearTables: vi.fn(),
    clearRootsByDerivation: vi.fn(),
    getOneDerivationBranchById: vi.fn(),
    checkLoadRootsByBranchId: vi.fn(),
    // the server accepts the save unless a test says otherwise
    createOrUpdateDerivationBranch: vi.fn((...args: unknown[]) => (args[2] as () => void)()),
    deleteDerivation: vi.fn((...args: unknown[]) => (args[args.length - 1] as () => void)()),
    confirmRejectDerivation: vi.fn((...args: unknown[]) => (args[args.length - 1] as () => void)()),
    clearConfirmRejectFailure: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: {
        derivFormulasLoading: false,
        loadingDerivationBranch: false,
        deleteFailure: false,
        confirmRejectFailure: false,
    },
    // the props the page gave the replaced child editors last
    children: { bases: undefined as unknown, multiComb: undefined as unknown },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadLookupTables", () => ({
    useCheckLoadLookupTables: () => [mocks.checkLoadLookupTables, false],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../modelOverview/formulasHooks/useCheckLoadDerivationFormulas", () => ({
    useCheckLoadDerivationFormulas: () => [mocks.checkLoadDerivationFormulas, mocks.status.derivFormulasLoading],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("./derivationCrudHooks/useClearRootsByDerivation", () => ({
    useClearRootsByDerivation: () => [mocks.clearRootsByDerivation],
}));
vi.mock("../redux/api/derivationCrudApi", () => ({
    useLazyGetOneDerivationBranchByIdQuery: () => [
        mocks.getOneDerivationBranchById,
        { isLoading: mocks.status.loadingDerivationBranch },
    ],
}));
vi.mock("./derivationCrudHooks/useCheckLoadRootsByBranchId", () => ({
    useCheckLoadRootsByBranchId: () => [mocks.checkLoadRootsByBranchId],
}));
vi.mock("./derivationCrudHooks/useCreateOrUpdateDerivationBranch", () => ({
    useCreateOrUpdateDerivationBranch: () => [mocks.createOrUpdateDerivationBranch, false],
}));
vi.mock("./derivationCrudHooks/useDeleteDerivationBranch", () => ({
    useDeleteDerivationBranch: () => [mocks.deleteDerivation, false, mocks.status.deleteFailure],
}));
vi.mock("./derivationCrudHooks/useConfirmRejectDerivationBranch", () => ({
    useConfirmRejectDerivationBranch: () => [
        mocks.confirmRejectDerivation,
        false,
        mocks.status.confirmRejectFailure,
        mocks.clearConfirmRejectFailure,
    ],
}));
// The child editors are replaced: the tests read the props the page gives them and call their callbacks
vi.mock("./BasesAndFreeMorphemes", () => ({
    default: (props: unknown) => {
        mocks.children.bases = props;
        return <div>ფუძეების რედაქტორი</div>;
    },
}));
vi.mock("../appcarcass/editorParts/MultiCombEditor", () => ({
    default: (props: unknown) => {
        mocks.children.multiComb = props;
        return <div>ფონეტიკური ცვლილებების რედაქტორი</div>;
    },
}));

type BasesProps = ComponentProps<typeof BasesAndFreeMorphemes>;
type MultiCombProps = ComponentProps<typeof MultiCombEditor>;

const basesProps = () => mocks.children.bases as BasesProps;
const multiCombProps = () => mocks.children.multiComb as MultiCombProps;

// --- the model ---------------------------------------------------------------------------------------------------

const classifiers: ILookup[] = [
    { id: 14, name: "ქეგლი" },
    { id: 1, name: "დიალექტიზმი" },
    { id: 4, name: "არქაიზმი" },
];

const derivationFormulasQuery: ILookup[] = [
    { id: 98, name: "გაფუძება -ის 143" },
    { id: 999, name: "ნაზმნარი 3" },
    { id: 82, name: "აფიქსაცია -ავ 18" },
    { id: 7, name: "კომპოზიცია 12" },
    { id: 6, name: "ზმნური გაფუძება 470" },
    { id: 8, name: "მიმღეობა 5" },
];

const phoneticsTypes: ILookup[] = [{ id: 36, name: "ა/ე მონაცვლე" }];

const morphemeGroups: MorphemeGroup[] = [
    { mogId: 1, mogName: "აფიქსები", mogAutoPhonetics: true },
    { mogId: 2, mogName: "გაფუძება", mogAutoPhonetics: false },
    { mogId: 3, mogName: "ზმნური", mogAutoPhonetics: false },
];

function derivationType(drtId: number, morphemeGroupId: number): DerivationType {
    return {
        drtId,
        drtKey: `type${drtId}`,
        drtName: `ტიპი ${drtId}`,
        morphemeGroupId,
        drtAutomatic: false,
        drtFolderName: `type${drtId}`,
    };
}

// type 9 points to a morpheme group that does not exist
const derivationTypes = [derivationType(5, 1), derivationType(4, 2), derivationType(6, 3), derivationType(9, 77)];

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
        mrSelectable: kind.selectable ?? false,
        mrInflectionSelectable: false,
        mrVerbCompositionSelectable: false,
        minNom: 0,
        maxNom: 0,
    };
}

const morphemeRanges = [
    range(12, 1, 3, { selectable: true }), // suffix
    range(10, 1, 2, { base: 1 }), // base
    range(11, 1, 1, { selectable: true }), // prefix
    range(13, 1, 4, {}), // neither a base nor selectable
    range(14, 1, 5, { selectable: true }), // not used by derivation type 5
    range(15, 1, 6, { selectable: true }), // its morpheme in model 82 has no number
    range(16, 1, 7, { base: 2 }), // its morpheme in model 82 is not the base
    range(17, 1, 8, { selectable: true }), // model 82 fixes its morpheme, so there is nothing to choose
    range(20, 2, 1, { base: 1 }),
    range(30, 3, 1, { base: 1, selectable: true }), // a wrong model: a base and selectable at once
];

function morpheme(mrpId: number, morphemeRangeId: number, mrpNom: number): Morpheme {
    return { mrpId, morphemeRangeId, mrpNom, mrpName: `მორფემა ${mrpId}`, mrpMorpheme: `m${mrpId}`, phoneticsTypeId: null };
}

const morphemes = [
    morpheme(100, 10, 1),
    morpheme(110, 11, -1),
    morpheme(111, 11, 1),
    morpheme(112, 11, 2),
    morpheme(120, 12, -1),
    morpheme(121, 12, 1),
    morpheme(122, 12, 0),
    morpheme(130, 13, 0),
    morpheme(140, 14, -1),
    morpheme(150, 15, 0),
    morpheme(160, 16, 0),
    morpheme(171, 17, 1),
    morpheme(200, 20, 1),
    morpheme(300, 30, 1),
];

// range 14 is used by derivation type 4 only
const rangesByDerivationTypes: MorphemeRangeByDerivationType[] = [
    ...[10, 11, 12, 13, 15, 16, 17].map((morphemeRangeId) => ({ derivationTypeId: 5, morphemeRangeId })),
    { derivationTypeId: 4, morphemeRangeId: 14 },
    { derivationTypeId: 4, morphemeRangeId: 20 },
    { derivationTypeId: 6, morphemeRangeId: 30 },
];

const phoneticsChanges: PhoneticsChangeQueryModel[] = [
    { phcId: 3, phcName: "კვეცა", onlyPhoneticsType: false },
    { phcId: 4, phcName: "მხოლოდ ტიპის", onlyPhoneticsType: true },
    { phcId: 5, phcName: "მეტათეზისი", onlyPhoneticsType: false },
];

// model 999 of the lookup has no formula; model 8 has an unknown derivation type
const derivationFormulas: DerivationFormula[] = [
    {
        dfId: 82,
        derivationTypeId: 5,
        formulaName: "-ავ 18",
        derivationFormulaDetails: [100, 110, 120, 140, 150, 160, 171],
    },
    { dfId: 98, derivationTypeId: 4, formulaName: "-ის 143", derivationFormulaDetails: [200] },
    { dfId: 6, derivationTypeId: 6, formulaName: "470", derivationFormulaDetails: [300] },
    { dfId: 7, derivationTypeId: 9, formulaName: "12", derivationFormulaDetails: [100] },
    { dfId: 8, derivationTypeId: 99, formulaName: "5", derivationFormulaDetails: [100] },
];

const lookups = {
    DerivationFormulasQuery: derivationFormulasQuery,
    Classifiers: classifiers,
    PhoneticsTypes: phoneticsTypes,
};

const tables = {
    DerivationTypes: derivationTypes,
    MorphemeGroups: morphemeGroups,
    ...morphemeRangeTables(morphemeRanges),
    MorphemeRangesByDerivationTypes: rangesByDerivationTypes,
    MorphemesQuery: morphemes,
    PhoneticsChangesQuery: phoneticsChanges,
};

const tableNamesForLoad = [
    "DerivationTypes",
    "MorphemeGroups",
    "MorphemeRanges",
    "MorphemeRangeNames",
    "MorphemeRangesByDerivationTypes",
    "MorphemesQuery",
    "PhoneticsChangesQuery",
];

const creator = { userName: "merab" };
const confirmer = { userName: "nino", appClaims: ["Edit", "Confirm"] };

// derivation 80 of root 7, made from model 82 with the free morpheme 112
function existing(changes: Partial<DerivationBranchData["derivationBranch"]> = {}): DerivationBranchData {
    return {
        derivationBranch: {
            dbrId: 80,
            derivationFormulaId: 82,
            dbrBaseName: "სჯულის",
            classifierId: 14,
            recordStatusId: 0,
            creator: "merab",
            applier: null,
            ...changes,
        },
        basePhoneticsCombDetails: [3],
        freeMorphemeIds: [112],
        derivationPredecessors: [{ baseNom: 1, parentBranchId: 500, phoneticsChangeId: 0, phoneticsTypeId: 0 }],
    };
}

function loaded(options: TestStoreOptions = {}): TestStoreOptions {
    return { user: creator, lookups, tables, derivationFormulas, ...options };
}

// --- rendering ---------------------------------------------------------------------------------------------------

function GoTo({ to }: { to: string }) {
    const navigate = useNavigate();
    return (
        <button type="button" onClick={() => navigate(to)}>
            {`გადასვლა ${to}`}
        </button>
    );
}

// from: the page the editor was opened from, so that "უარი" has somewhere to go back to
function renderEditor(path: string, options: TestStoreOptions, from?: string) {
    const store = createTestStore(options);
    const dispatch = vi.spyOn(store, "dispatch");
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={from ? [from, path] : [path]} initialIndex={from ? 1 : 0}>
                <Routes>
                    <Route path="/derivEdit/:dbrId/:rootId" element={<DerivationEdit />} />
                    <Route path="/derivEdit/:dbrId" element={<DerivationEdit />} />
                    <Route path="/derivEdit" element={<DerivationEdit />} />
                    <Route path="/basesearch" element={<div>ძირების ძებნა</div>} />
                </Routes>
                <GoTo to="/derivEdit" />
                <GoTo to="/derivEdit/81/7" />
            </MemoryRouter>
        </Provider>
    );
    return { store, dispatch };
}

// the tables arrive after the page has opened
function deliverTables(store: TestStore) {
    act(() => {
        store.dispatch(
            setMultipleLookupTableData({ realyNeedLookupTables: Object.keys(lookups), tablesData: lookups })
        );
        store.dispatch(setMultipleTableData({ realyNeedTables: Object.keys(tables), tablesData: tables }));
        store.dispatch(setDerivationFormulas(derivationFormulas));
    });
}

const modelSelect = () => screen.getByLabelText("დერივაციის მოდელი");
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
    return mocks.createOrUpdateDerivationBranch.mock.lastCall?.[1] as DerivationBranchData;
}

describe("DerivationEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.assign(mocks.status, {
            derivFormulasLoading: false,
            loadingDerivationBranch: false,
            deleteFailure: false,
            confirmRejectFailure: false,
        });
        mocks.children.bases = undefined;
        mocks.children.multiComb = undefined;
    });

    describe("loading", () => {
        it("asks once for the lookups, the tables and the derivation formulas it needs", () => {
            const { store } = renderEditor("/derivEdit", { user: creator });
            deliverTables(store);

            expect(mocks.checkLoadLookupTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadLookupTables).toHaveBeenCalledWith([
                "DerivationFormulasQuery",
                "Classifiers",
                "PhoneticsTypes",
            ]);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(tableNamesForLoad);
            expect(mocks.checkLoadDerivationFormulas).toHaveBeenCalledTimes(1);
        });

        it.each<[string, TestStoreOptions, Partial<typeof mocks.status>]>([
            ["all master data is", { mdWorkingOnLoad: true }, {}],
            ["one of the tables is", { mdWorkingOnLoadingTables: { MorphemeGroups: false, MorphemesQuery: true } }, {}],
            ["the roots are", { rootLoading: true }, {}],
            ["the derivation formulas are", {}, { derivFormulasLoading: true }],
            ["the derivation is", {}, { loadingDerivationBranch: true }],
        ])("waits while %s loading", (_, options, status) => {
            Object.assign(mocks.status, status);
            renderEditor("/derivEdit", loaded(options));

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
            expect(screen.queryByLabelText("დერივაციის მოდელი")).not.toBeInTheDocument();
        });

        it("does not wait for tables that have finished loading", () => {
            renderEditor("/derivEdit", loaded({ mdWorkingOnLoadingTables: { MorphemeGroups: false } }));

            expect(screen.queryByText("მოიცადე...")).not.toBeInTheDocument();
            expect(modelSelect()).toBeInTheDocument();
        });

        it("shows the load errors instead of the editor", () => {
            const { store } = renderEditor("/derivEdit", loaded());

            act(() => {
                store.dispatch(setAlertApiLoadError([{ errorCode: "TableNotFound", errorMessage: "ცხრილი ვერ ჩაიტვირთა" }]));
            });

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
            expect(screen.getByText("ცხრილი ვერ ჩაიტვირთა")).toBeInTheDocument();
            expect(screen.queryByLabelText("დერივაციის მოდელი")).not.toBeInTheDocument();
        });

        it.each([...Object.keys(lookups), ...Object.keys(tables)])(
            "reports a loading problem while %s is missing",
            (tableName) => {
                const withoutTable = <T extends object>(repo: T) =>
                    Object.fromEntries(Object.entries(repo).filter(([name]) => name !== tableName));
                renderEditor("/derivEdit", loaded({ lookups: withoutTable(lookups), tables: withoutTable(tables) }));

                expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა!" })).toBeInTheDocument();
                expect(screen.queryByLabelText("დერივაციის მოდელი")).not.toBeInTheDocument();
            }
        );

        it("reports a loading problem while the derivation of the address is not there", () => {
            renderEditor("/derivEdit/80", loaded());

            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა!" })).toBeInTheDocument();
            expect(mocks.getOneDerivationBranchById).toHaveBeenCalledWith(80);
            expect(mocks.checkLoadRootsByBranchId).toHaveBeenCalledWith(80);
        });
    });

    describe("a new derivation", () => {
        it("shows an empty derivation editor", () => {
            renderEditor("/derivEdit", loaded());

            expect(screen.getByRole("heading", { name: "იქმნება ახალი დერივაცია" })).toBeInTheDocument();
            expect(screen.getByLabelText("შედეგი")).toHaveValue("");
            expect(screen.getByText("მთავარი პარამეტრები")).toBeInTheDocument();
            expect(modelSelect()).toHaveValue("0");
            expect(classifierSelect()).toHaveValue("0");
            expect(mocks.getOneDerivationBranchById).not.toHaveBeenCalled();
            expect(mocks.checkLoadRootsByBranchId).not.toHaveBeenCalled();
        });

        // seen on prod on 2026-12-10: a new derivation had the delete button and the confirmation buttons
        it.each([
            ["a user", creator],
            ["a confirmer", confirmer],
        ])("offers %s neither deleting nor confirming", (_, user) => {
            renderEditor("/derivEdit", loaded({ user }));

            expect(screen.queryByRole("heading", { name: "დერივაციის რედაქტორი" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ დერივაციის წაშლა" })).not.toBeInTheDocument();
            expect(screen.queryByLabelText("სტატუსი")).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "დადასტურება" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "მთლიანი უარყოფა" })).not.toBeInTheDocument();
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeInTheDocument();
        });

        it("lists the classifiers by name after 'არცერთი'", () => {
            renderEditor("/derivEdit", loaded());

            expect(optionsOf(classifierSelect())).toEqual([
                ["0", "არცერთი"],
                ["4", "არქაიზმი"],
                ["1", "დიალექტიზმი"],
                ["14", "ქეგლი"],
            ]);
        });

        it("lists the derivation models by name", () => {
            renderEditor("/derivEdit", loaded());

            expect(optionsOf(modelSelect())).toEqual([
                ["0", "აირჩიე დერივაციის მოდელი"],
                ["82", "აფიქსაცია -ავ 18"],
                ["98", "გაფუძება -ის 143"],
                ["6", "ზმნური გაფუძება 470"],
                ["7", "კომპოზიცია 12"],
                ["8", "მიმღეობა 5"],
                ["999", "ნაზმნარი 3"],
            ]);
        });

        it("cannot be created before a derivation model is chosen", () => {
            renderEditor("/derivEdit", loaded());

            expect(screen.getByText("დერივაციის მოდელი არჩეული უნდა იყოს")).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
            expect(screen.queryByText("ფუძეების რედაქტორი")).not.toBeInTheDocument();
        });

        it("stays on the page and does not send a form that has errors", () => {
            renderEditor("/derivEdit", loaded());
            const form = modelSelect().closest("form") as HTMLFormElement;
            const submit = createEvent.submit(form);

            fireEvent(form, submit);

            expect(submit.defaultPrevented).toBe(true);
            expect(mocks.createOrUpdateDerivationBranch).not.toHaveBeenCalled();
            expect(mocks.clearTables).not.toHaveBeenCalled();
        });

        it("shows the ranges of the chosen model with their morphemes", async () => {
            renderEditor("/derivEdit", loaded());

            await userEvent.setup().selectOptions(modelSelect(), "82");

            expect(modelSelect()).toHaveValue("82");
            const bases = basesProps();
            expect(bases.ranges.map((r) => [r.mrId, r.minNom, r.maxNom])).toEqual([
                [11, 0, 2],
                [10, 1, 1],
                [12, 0, 1],
            ]);
            expect(bases.morphemes).toEqual([0, 100, 122]);
            expect(bases.autoPhonetics).toBe(true);
            expect(bases.selectPhoneticsType).toBe(false);
            expect(bases.morphemesdPath).toBe("morphemes");
            expect(bases.morphemesQuery).toEqual(morphemes);
            expect(bases.phoneticsTypes).toEqual(phoneticsTypes);
            expect(bases.phoneticsChangesQuery).toEqual(phoneticsChanges);
            expect(bases.predecessors).toEqual([]);
            expect(screen.queryByText("დერივაციის მოდელი არჩეული უნდა იყოს")).not.toBeInTheDocument();
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeEnabled();
        });

        it("finds the chosen model when the formulas arrive after the tables", async () => {
            const { store } = renderEditor("/derivEdit", { user: creator, lookups, tables });
            act(() => store.dispatch(setDerivationFormulas(derivationFormulas)));

            await userEvent.setup().selectOptions(modelSelect(), "82");

            expect(screen.queryByText("ფორმულა ვერ მოიძებნა")).not.toBeInTheDocument();
            expect(basesProps().ranges.map((r) => r.mrId)).toEqual([11, 10, 12]);
            expect(basesProps().morphemes).toEqual([0, 100, 122]);
        });

        it("offers the phonetics changes of the result without the type-only ones", async () => {
            renderEditor("/derivEdit", loaded());

            await userEvent.setup().selectOptions(modelSelect(), "82");

            const multiComb = multiCombProps();
            expect(multiComb.label).toBe("შედეგის ფონეტიკური შესაძლებლობები");
            expect(multiComb.controlGroupId).toBe("basePhoneticsCombDetails");
            expect(multiComb.IntValueList).toEqual([]);
            expect(multiComb.dataMember).toEqual([phoneticsChanges[0], phoneticsChanges[2]]);
            expect(multiComb.firstItem).toEqual({ id: 0, name: "აირჩიე ფონეტიკური ცვლილება" });
            expect(multiComb.valueMember).toBe("phcId");
            expect(multiComb.displayMember).toBe("phcName");
        });

        it("creates the derivation with the chosen classifier, model and free morphemes", async () => {
            const user = userEvent.setup();
            renderEditor("/derivEdit", loaded());

            await user.selectOptions(classifierSelect(), "14");
            await user.selectOptions(modelSelect(), "82");
            act(() => basesProps().onMorphemeChange(0, 112));
            act(() => basesProps().onMorphemeChange(2, 121));
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createOrUpdateDerivationBranch).toHaveBeenCalledWith(0, {
                derivationBranch: {
                    dbrId: 0,
                    classifierId: 14,
                    derivationFormulaId: 82,
                    dbrBaseName: "",
                    recordStatusId: 0,
                    creator: "",
                },
                basePhoneticsCombDetails: [],
                freeMorphemeIds: [112, 121],
                derivationPredecessors: [],
            }, expect.any(Function));
        });

        it("keeps what was chosen and shows the error when the server refuses the save", async () => {
            const user = userEvent.setup();
            mocks.createOrUpdateDerivationBranch.mockImplementationOnce(() => {});
            const { store } = renderEditor("/derivEdit", loaded());

            await user.selectOptions(modelSelect(), "82");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));
            act(() => {
                store.dispatch(setAlertApiMutationError([{ errorCode: "x", errorMessage: "შენახვა ვერ მოხერხდა" }]));
            });

            expect(mocks.createOrUpdateDerivationBranch).toHaveBeenCalledTimes(1);
            expect(mocks.clearTables).not.toHaveBeenCalled();
            expect(screen.getByText("შენახვა ვერ მოხერხდა")).toBeInTheDocument();
            expect(modelSelect()).toHaveValue("82");
        });

        it("clears the cached data the new derivation changes", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/derivEdit", loaded());

            await user.selectOptions(modelSelect(), "82");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(mocks.clearRootsByDerivation).not.toHaveBeenCalled();
            expect(dispatch).toHaveBeenCalledWith(clearMemo());
            expect(dispatch).toHaveBeenCalledWith(clearForConfirmRootsPagesMemo());
        });

        it("clears the earlier messages when it saves", async () => {
            const user = userEvent.setup();
            renderEditor("/derivEdit", loaded());
            await user.selectOptions(modelSelect(), "999");
            await user.selectOptions(modelSelect(), "82");
            expect(screen.getByText("ფორმულა ვერ მოიძებნა")).toBeInTheDocument();

            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(screen.queryByText("ფორმულა ვერ მოიძებნა")).not.toBeInTheDocument();
        });

        it("counts as free morphemes only the chosen non-base morphemes that have a number", async () => {
            const user = userEvent.setup();
            renderEditor("/derivEdit", loaded());
            await user.selectOptions(modelSelect(), "82");
            const save = screen.getByRole("button", { name: "შექმნა" });

            await user.click(save);
            expect(lastSaved().freeMorphemeIds).toEqual([]);

            act(() => basesProps().onMorphemeChange(0, 111));
            await user.click(save);
            expect(lastSaved().freeMorphemeIds).toEqual([111]);

            act(() => basesProps().onMorphemeChange(0, 0));
            await user.click(save);
            expect(lastSaved().freeMorphemeIds).toEqual([]);
            expect(basesProps().morphemes).toEqual([0, 100, 122]);
        });

        it("adds, changes and removes the predecessors of the bases", async () => {
            renderEditor("/derivEdit", loaded());
            await userEvent.setup().selectOptions(modelSelect(), "82");

            act(() => basesProps().onPredecessorChange(1, baseLink(500)));
            expect(basesProps().predecessors).toEqual([{ baseNom: 1, parentBranchId: 500, phoneticsChangeId: null }]);

            act(() => basesProps().onPredecessorChange(1, baseLink(600)));
            act(() => basesProps().onPredecessorChange(2, baseLink(700)));
            expect(basesProps().predecessors).toEqual([
                { baseNom: 1, parentBranchId: 600, phoneticsChangeId: null },
                { baseNom: 2, parentBranchId: 700, phoneticsChangeId: null },
            ]);

            act(() => basesProps().onPredecessorChange(1, noBaseLink));
            expect(basesProps().predecessors).toEqual([{ baseNom: 2, parentBranchId: 700, phoneticsChangeId: null }]);

            act(() => basesProps().onPredecessorChange(1, noBaseLink));
            expect(basesProps().predecessors).toEqual([{ baseNom: 2, parentBranchId: 700, phoneticsChangeId: null }]);
        });

        it("sets the phonetics change of an existing predecessor only", async () => {
            renderEditor("/derivEdit", loaded());
            await userEvent.setup().selectOptions(modelSelect(), "82");
            act(() => basesProps().onPredecessorChange(1, baseLink(500)));

            act(() => basesProps().onPredecessorPhoneticsTypeChange(1, 3));
            act(() => basesProps().onPredecessorPhoneticsTypeChange(2, 5));

            expect(basesProps().predecessors).toEqual([{ baseNom: 1, parentBranchId: 500, phoneticsChangeId: 3 }]);
        });

        it("saves a predecessor without a phonetics change with null", async () => {
            const user = userEvent.setup();
            renderEditor("/derivEdit", loaded());
            await user.selectOptions(modelSelect(), "82");
            act(() => basesProps().onPredecessorChange(1, baseLink(500)));
            act(() => basesProps().onPredecessorChange(2, baseLink(700)));
            act(() => basesProps().onPredecessorPhoneticsTypeChange(1, 0));
            act(() => basesProps().onPredecessorPhoneticsTypeChange(2, 5));

            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(lastSaved().derivationPredecessors).toEqual([
                { baseNom: 1, parentBranchId: 500, phoneticsChangeId: null },
                { baseNom: 2, parentBranchId: 700, phoneticsChangeId: 5 },
            ]);
        });

        it("adds, sets and removes the phonetics changes of the result", async () => {
            const user = userEvent.setup();
            renderEditor("/derivEdit", loaded());
            await user.selectOptions(modelSelect(), "82");
            const save = screen.getByRole("button", { name: "შექმნა" });
            const fieldPath = (index: number) => `${multiCombProps().controlGroupId}[${index}]`;

            act(() => multiCombProps().onPlusButtonClick());
            expect(multiCombProps().IntValueList).toEqual([0]);
            expect(save).toBeDisabled();

            act(() => multiCombProps().onChangeComboValue(fieldPath(0), 0, 5));
            act(() => multiCombProps().onPlusButtonClick());
            act(() => multiCombProps().onChangeComboValue(fieldPath(1), 1, 3));
            expect(multiCombProps().IntValueList).toEqual([5, 3]);

            act(() => multiCombProps().onTrashButtonClick(0));
            expect(multiCombProps().IntValueList).toEqual([3]);

            await user.click(save);
            expect(lastSaved().basePhoneticsCombDetails).toEqual([3]);
        });

        it("asks to choose the phonetics change of an empty result combo", async () => {
            renderEditor("/derivEdit", loaded());
            await userEvent.setup().selectOptions(modelSelect(), "82");

            act(() => multiCombProps().onPlusButtonClick());

            expect(screen.getByRole("alert")).toHaveTextContent(
                /^გამოყოფილ უჯრაში ფონეტიკური ცვლილება არჩეული უნდა იყოს$/
            );
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
        });

        it.each([
            ["999", "FormulaNotFound", "ფორმულა ვერ მოიძებნა"],
            ["8", "DerivationTypeNotFound", "დერივაციის ტიპი ვერ მოიძებნა"],
            ["7", "MorphemeGroupNotFound", "მორფემების ჯგუფი ვერ მოიძებნა"],
        ])("reports that model %s cannot be used", async (dfId, errorCode, errorMessage) => {
            const { store } = renderEditor("/derivEdit", loaded());

            await userEvent.setup().selectOptions(modelSelect(), dfId);

            expect(screen.getByText(errorMessage)).toBeInTheDocument();
            expect(store.getState().alertState.alert.ClientRunTime).toEqual([{ errorCode, errorMessage }]);
            expect(modelSelect()).toHaveValue("0");
            expect(screen.queryByText("ფუძეების რედაქტორი")).not.toBeInTheDocument();
        });

        it("reports a model whose base range is selectable too, but keeps it chosen", async () => {
            renderEditor("/derivEdit", loaded());

            await userEvent.setup().selectOptions(modelSelect(), "6");

            expect(
                screen.getByText(
                    "არასწორი მოდელი, ერთერთი რანგი გამოცხადებულია როგორც ფუძე და ერთდროულად როგორც ასარჩევი მორფემა"
                )
            ).toBeInTheDocument();
            expect(modelSelect()).toHaveValue("6");
            expect(basesProps().ranges.map((r) => r.mrId)).toEqual([30]);
            expect(basesProps().morphemes).toEqual([300]);
            expect(basesProps().autoPhonetics).toBe(false);
        });

        it("goes back and clears the messages on 'უარი'", async () => {
            const user = userEvent.setup();
            const { store } = renderEditor("/derivEdit", loaded(), "/basesearch");
            await user.selectOptions(modelSelect(), "999");

            await user.click(screen.getByRole("button", { name: "უარი" }));

            expect(screen.getByText("ძირების ძებნა")).toBeInTheDocument();
            expect(store.getState().alertState.alert).toEqual({});
        });
    });

    describe("an existing derivation", () => {
        it("loads the derivation and its roots by the address", () => {
            renderEditor("/derivEdit/80/7", loaded({ derivationBranchForEdit: existing() }));

            expect(mocks.getOneDerivationBranchById).toHaveBeenCalledWith(80);
            expect(mocks.checkLoadRootsByBranchId).toHaveBeenCalledWith(80);
        });

        it("shows the loaded derivation", () => {
            renderEditor("/derivEdit/80/7", loaded({ derivationBranchForEdit: existing() }));

            expect(screen.getByRole("heading", { name: "დერივაციის რედაქტორი" })).toBeInTheDocument();
            expect(screen.getByLabelText("შედეგი")).toHaveValue("სჯულის");
            expect(classifierSelect()).toHaveValue("14");
            expect(modelSelect()).toHaveValue("82");
            expect(basesProps().morphemes).toEqual([112, 100, 122]);
            expect(basesProps().predecessors).toEqual(existing().derivationPredecessors);
            expect(multiCombProps().IntValueList).toEqual([3]);
            expect(screen.getByRole("button", { name: "შენახვა" })).toBeEnabled();
        });

        it("shows the loaded derivation once its tables arrive", () => {
            const { store } = renderEditor("/derivEdit/80/7", { user: creator, derivationBranchForEdit: existing() });
            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა!" })).toBeInTheDocument();

            deliverTables(store);

            expect(modelSelect()).toHaveValue("82");
            expect(basesProps().morphemes).toEqual([112, 100, 122]);
            expect(basesProps().autoPhonetics).toBe(true);
        });

        // the order seen on prod: the tables, then the formulas, then the derivation
        it("shows the loaded derivation when its formulas arrive after the tables", () => {
            const { store } = renderEditor("/derivEdit/80/7", { user: creator, lookups, tables });

            act(() => store.dispatch(setDerivationFormulas(derivationFormulas)));
            act(() => store.dispatch(setDerivationBranchForEdit(existing())));

            expect(screen.queryByText("ფორმულა ვერ მოიძებნა")).not.toBeInTheDocument();
            expect(modelSelect()).toHaveValue("82");
            expect(basesProps().ranges.map((r) => r.mrId)).toEqual([11, 10, 12]);
            expect(basesProps().morphemes).toEqual([112, 100, 122]);
        });

        it("saves the changes with the ids of the derivation and the root", async () => {
            const user = userEvent.setup();
            renderEditor("/derivEdit/80/7", loaded({ derivationBranchForEdit: existing() }));

            act(() => basesProps().onMorphemeChange(2, 121));
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.createOrUpdateDerivationBranch).toHaveBeenCalledWith(7, {
                ...existing(),
                freeMorphemeIds: [112, 121],
                derivationPredecessors: [{ baseNom: 1, parentBranchId: 500, phoneticsChangeId: null, phoneticsTypeId: 0 }],
            }, expect.any(Function));
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(mocks.clearRootsByDerivation).toHaveBeenCalledWith(80);
        });

        it("keeps the model chosen when its morpheme group is not found", () => {
            renderEditor("/derivEdit/80/7", loaded({ derivationBranchForEdit: existing({ derivationFormulaId: 7 }) }));

            expect(screen.getByText("მორფემების ჯგუფი ვერ მოიძებნა")).toBeInTheDocument();
            expect(modelSelect()).toHaveValue("7");
            expect(basesProps().ranges).toEqual([]);
            expect(basesProps().morphemes).toEqual([]);
            expect(basesProps().autoPhonetics).toBe(false);
        });

        it("ignores a derivation left from an earlier edit when a new one is made", () => {
            renderEditor("/derivEdit", loaded({ derivationBranchForEdit: existing() }));

            expect(modelSelect()).toHaveValue("0");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("");
        });

        it("clears the messages when it opens a derivation", () => {
            const { store, dispatch } = renderEditor(
                "/derivEdit/80/7",
                loaded({
                    derivationBranchForEdit: existing(),
                    alerts: { ClientRunTime: [{ errorCode: "Old", errorMessage: "ძველი შეცდომა" }] },
                })
            );

            expect(dispatch).toHaveBeenCalledWith(clearAllAlerts());
            expect(store.getState().alertState.alert).toEqual({});
            expect(screen.queryByText("ძველი შეცდომა")).not.toBeInTheDocument();
        });

        it("starts an empty form when the address moves to a new derivation", async () => {
            renderEditor("/derivEdit/80/7", loaded({ derivationBranchForEdit: existing() }));
            expect(modelSelect()).toHaveValue("82");

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /derivEdit" }));

            expect(modelSelect()).toHaveValue("0");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("");
        });

        it("drops the delete button and the confirmation when the address moves to a new derivation", async () => {
            renderEditor("/derivEdit/80/7", loaded({ user: confirmer, derivationBranchForEdit: existing({ creator: "nino" }) }));
            expect(screen.getByRole("button", { name: "ამ დერივაციის წაშლა" })).toBeInTheDocument();
            expect(screen.getByLabelText("სტატუსი")).toHaveValue("ახალი");

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /derivEdit" }));

            expect(screen.getByRole("heading", { name: "იქმნება ახალი დერივაცია" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ დერივაციის წაშლა" })).not.toBeInTheDocument();
            expect(screen.queryByLabelText("სტატუსი")).not.toBeInTheDocument();
        });

        it("loads the other derivation when the address moves to it", async () => {
            renderEditor("/derivEdit/80/7", loaded({ derivationBranchForEdit: existing() }));

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /derivEdit/81/7" }));

            expect(mocks.getOneDerivationBranchById).toHaveBeenLastCalledWith(81);
            expect(mocks.checkLoadRootsByBranchId).toHaveBeenLastCalledWith(81);
        });
    });

    describe("rights", () => {
        it("lets the creator of a new-status derivation save and delete it", () => {
            renderEditor("/derivEdit/80/7", loaded({ derivationBranchForEdit: existing() }));

            expect(screen.getByRole("button", { name: "შენახვა" })).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "ამ დერივაციის წაშლა" })).toBeInTheDocument();
        });

        it("does not let somebody else change a new-status derivation", () => {
            renderEditor(
                "/derivEdit/80/7",
                loaded({ user: { userName: "nino" }, derivationBranchForEdit: existing() })
            );

            expect(screen.queryByRole("button", { name: "შენახვა" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ დერივაციის წაშლა" })).not.toBeInTheDocument();
        });

        it("lets a confirmer change a confirmed derivation", () => {
            renderEditor(
                "/derivEdit/80/7",
                loaded({ user: confirmer, derivationBranchForEdit: existing({ recordStatusId: 2 }) })
            );

            expect(screen.getByRole("button", { name: "შენახვა" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "მთლიანი დადასტურება" })).not.toBeInTheDocument();
        });

        it("does not let a logged-out user create or confirm a derivation", () => {
            renderEditor("/derivEdit", loaded({ user: undefined }));

            expect(modelSelect()).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "შექმნა" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "მთლიანი დადასტურება" })).not.toBeInTheDocument();
        });
    });

    describe("deleting", () => {
        it("deletes the derivation after the question and clears the cached data", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/derivEdit/80/7", loaded({ derivationBranchForEdit: existing() }));

            await user.click(screen.getByRole("button", { name: "ამ დერივაციის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(within(dialog).getByText("იშლება დერივაცია")).toBeInTheDocument();
            expect(
                within(dialog).getByText('დარწმუნებული ხართ, რომ გსურთ წაშალოთ დერივაცია "სჯულის"')
            ).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deleteDerivation).toHaveBeenCalledWith(80, 7, expect.any(Function));
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(mocks.clearRootsByDerivation).toHaveBeenCalledWith(80);
            expect(dispatch).toHaveBeenCalledWith(clearMemo());
            expect(dispatch).toHaveBeenCalledWith(clearForConfirmRootsPagesMemo());
        });

        it("reports a failed deletion and lets it be dismissed", async () => {
            mocks.status.deleteFailure = true;
            const { dispatch } = renderEditor("/derivEdit/80/7", loaded({ derivationBranchForEdit: existing() }));

            const dialog = await screen.findByRole("dialog");
            expect(within(dialog).getByText("დერივაციის წაშლისას მოხდა შეცდომა, წაშლა ვერ მოხერხდა")).toBeInTheDocument();
            await userEvent.setup().click(within(dialog).getByRole("button", { name: "კარგი" }));

            expect(dispatch).toHaveBeenCalledWith(setDeleteFailureDerivation(false));
        });
    });

    describe("confirming", () => {
        it("shows the status of the derivation to a confirmer", () => {
            renderEditor("/derivEdit/80/7", loaded({ user: confirmer, derivationBranchForEdit: existing() }));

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
            renderEditor("/derivEdit/80/7", loaded({ user: confirmer, derivationBranchForEdit: existing() }));

            await user.click(screen.getByRole("button", { name: button }));
            const dialog = await screen.findByRole("dialog");
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.confirmRejectDerivation).toHaveBeenCalledWith(80, 7, confirm, withAll, expect.any(Function));
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(mocks.clearRootsByDerivation).toHaveBeenCalledWith(80);
        });

        it("hides the confirmation from users without the confirm right", () => {
            renderEditor(
                "/derivEdit/80/7",
                loaded({ user: { userName: "merab", appClaims: ["Edit"] }, derivationBranchForEdit: existing() })
            );

            expect(screen.queryByLabelText("სტატუსი")).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "მთლიანი დადასტურება" })).not.toBeInTheDocument();
        });

        it("reports a failed confirmation and lets it be dismissed", async () => {
            mocks.status.confirmRejectFailure = true;
            renderEditor("/derivEdit/80/7", loaded({ user: confirmer, derivationBranchForEdit: existing() }));

            const dialog = await screen.findByRole("dialog");
            expect(
                within(dialog).getByText("ცვლილებების დადასტურებისას მოხდა შეცდომა, დადასტურება ვერ მოხერხდა")
            ).toBeInTheDocument();
            await userEvent.setup().click(within(dialog).getByRole("button", { name: "კარგი" }));

            expect(mocks.clearConfirmRejectFailure).toHaveBeenCalled();
        });
    });
});
