//DerivationFormulaEdit.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import alertReducer from "../appcarcass/redux/slices/alertSlice";
import dataTypesReducer, { setDataTypes } from "../appcarcass/redux/slices/dataTypesSlice";
import masterDataReducer, { setMultipleTableData } from "../appcarcass/redux/slices/masterdataSlice";
import type { DataTypeFfModel } from "../appcarcass/redux/types/dataTypesTypes";
import type {
    DerivationType,
    Morpheme,
    MorphemeRange,
    MorphemeRangeByDerivationType,
    PhoneticsType,
} from "../masterData/mdTypes";
import derivationFormulasCrudReducer, {
    setDerivationFormulaForEdit,
} from "../redux/slices/derivationFormulasCrudSlice";
import { morphemeRangeTables } from "../testUtils/morphemeRangeTables";
import DerivationFormulaEdit from "./DerivationFormulaEdit";
import type { DerivationFormulaFormData } from "./DerivationFormulaFormData";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    clearTables: vi.fn(),
    getOneDerivationFormulaById: vi.fn(),
    createDerivationFormula: vi.fn(),
    updateDerivationFormula: vi.fn(),
    deleteDerivationFormula: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { loadingDerivationFormula: false },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("../redux/api/derivationFormulasCrudApi", () => ({
    useLazyGetOneDerivationFormulaByIdQuery: () => [
        mocks.getOneDerivationFormulaById,
        { isLoading: mocks.status.loadingDerivationFormula },
    ],
    useCreateDerivationFormulaMutation: () => [mocks.createDerivationFormula, { isLoading: false }],
    useUpdateDerivationFormulaMutation: () => [mocks.updateDerivationFormula, { isLoading: false }],
    useDeleteDerivationFormulaMutation: () => [mocks.deleteDerivationFormula, { isLoading: false, isError: false }],
}));

// --- the model ---------------------------------------------------------------------------------------------------

function derivationType(drtId: number, morphemeGroupId: number, drtAutomatic = false): DerivationType {
    return {
        drtId,
        drtKey: `type${drtId}`,
        drtName: `ტიპი ${drtId}`,
        morphemeGroupId,
        drtAutomatic,
        drtFolderName: `type${drtId}`,
    };
}

// type 3 is automatic, so it is not offered
const derivationTypes = [derivationType(5, 1), derivationType(4, 2), derivationType(3, 1, true)];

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
    range(12, 1, 2, { selectable: true }), // suffix
    range(10, 1, 1, { base: 1 }), // base
    range(11, 1, 0, { selectable: true }), // prefix
    range(13, 1, 3, { selectable: true }), // not used by derivation type 5
    range(20, 2, 0, { base: 1 }),
];

function morpheme(mrpId: number, morphemeRangeId: number, mrpNom: number, mrpName: string): Morpheme {
    return { mrpId, morphemeRangeId, mrpNom, mrpName, mrpMorpheme: mrpName, phoneticsTypeId: null };
}

// the morphemes with number 0 are the empty ones
const morphemes = [
    morpheme(100, 10, 1, "ფუძე"),
    morpheme(110, 11, -1, "სა"),
    morpheme(111, 11, 0, "∅"),
    morpheme(120, 12, -1, "ელ"),
    morpheme(121, 12, 0, "∅"),
    morpheme(130, 13, -1, "ურ"),
    morpheme(200, 20, 1, "ძირი"),
];

const rangesByDerivationTypes: MorphemeRangeByDerivationType[] = [
    { derivationTypeId: 5, morphemeRangeId: 10 },
    { derivationTypeId: 5, morphemeRangeId: 11 },
    { derivationTypeId: 5, morphemeRangeId: 12 },
    { derivationTypeId: 4, morphemeRangeId: 20 },
];

const phoneticsTypes: PhoneticsType[] = [
    { phtId: 36, phtName: "ა/ე მონაცვლე", phtLastLetter: 2, phtDistance: 1, phtNote: null, phtSlab: 0, phtSlabCount: 0 },
];

const tables = {
    ...morphemeRangeTables(morphemeRanges),
    MorphemesQuery: morphemes,
    DerivationTypes: derivationTypes,
    PhoneticsTypes: phoneticsTypes,
    MorphemeRangesByDerivationTypes: rangesByDerivationTypes,
};

const tableNamesForLoad = [
    "MorphemeRanges",
    "MorphemeRangeNames",
    "MorphemesQuery",
    "DerivationTypes",
    "PhoneticsTypes",
    "MorphemeRangesByDerivationTypes",
];

const dataType: DataTypeFfModel = {
    dtTable: "DerivationFormulas",
    dtName: "დერივაციის ფორმულები",
    dtNameNominative: "დერივაციის ფორმულა",
    dtNameGenitive: "დერივაციის ფორმულის",
    idFieldName: "dfId",
    keyFieldName: null,
    nameFieldName: "formulaName",
    create: true,
    update: true,
    delete: true,
};

// formula 7: სა-ფუძე-ელ of derivation type 5
function formula7(): DerivationFormulaFormData {
    return {
        derivationFormula: {
            dfId: 7,
            derivationTypeId: 5,
            dfAutoNounInflection: false,
            dfAutoPhoneticsType: null,
            formulaName: "სა-ელ",
        },
        morphemeIds: [110, 100, 120],
    };
}

// formula 8: ძირი of derivation type 4
function formula8(): DerivationFormulaFormData {
    return {
        derivationFormula: {
            dfId: 8,
            derivationTypeId: 4,
            dfAutoNounInflection: true,
            dfAutoPhoneticsType: 36,
            formulaName: "ძირეული",
        },
        morphemeIds: [200],
    };
}

// --- rendering ---------------------------------------------------------------------------------------------------

const rootReducer = combineReducers({
    alertState: alertReducer,
    masterDataState: masterDataReducer,
    dataTypesState: dataTypesReducer,
    derivationFormulasCrudState: derivationFormulasCrudReducer,
});

interface StoreOptions {
    withTables?: boolean;
    mdWorkingOnLoad?: boolean;
    forEdit?: DerivationFormulaFormData;
}

function createStore({ withTables = true, mdWorkingOnLoad = false, forEdit }: StoreOptions) {
    const initial = rootReducer(undefined, { type: "@@test/init" });
    const store = configureStore({
        reducer: rootReducer,
        preloadedState: { ...initial, masterDataState: { ...initial.masterDataState, mdWorkingOnLoad } },
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
    store.dispatch(setDataTypes([dataType]));
    if (withTables)
        store.dispatch(setMultipleTableData({ realyNeedTables: Object.keys(tables), tablesData: tables }));
    if (forEdit) store.dispatch(setDerivationFormulaForEdit(forEdit));
    return store;
}

function GoTo({ to }: { to: string }) {
    const navigate = useNavigate();
    return (
        <button type="button" onClick={() => navigate(to)}>
            {`გადასვლა ${to}`}
        </button>
    );
}

function renderEditor(path: string, options: StoreOptions = {}) {
    const store = createStore(options);
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/derivationFormulaEdit/:dfId" element={<DerivationFormulaEdit />} />
                    <Route path="/derivationFormulaEdit" element={<DerivationFormulaEdit />} />
                </Routes>
                <GoTo to="/derivationFormulaEdit" />
                <GoTo to="/derivationFormulaEdit/8" />
            </MemoryRouter>
        </Provider>
    );
    return store;
}

const typeSelect = () => screen.getByLabelText("დერივაციის ტიპი");
const nameInput = () => screen.getByLabelText("ფორმულის სახელი");
const result = () => screen.getByLabelText("შედეგი");

function optionsOf(select: HTMLElement) {
    return within(select)
        .getAllByRole("option")
        .map((option) => [option.getAttribute("value"), option.textContent]);
}

describe("DerivationFormulaEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.status.loadingDerivationFormula = false;
    });

    describe("loading", () => {
        it("asks for the tables it needs", () => {
            renderEditor("/derivationFormulaEdit");

            expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(tableNamesForLoad);
        });

        it.each<[string, StoreOptions, boolean]>([
            ["the master data is", { mdWorkingOnLoad: true }, false],
            ["the formula is", {}, true],
        ])("waits while %s loading", (_, options, loadingDerivationFormula) => {
            mocks.status.loadingDerivationFormula = loadingDerivationFormula;
            renderEditor("/derivationFormulaEdit/7", options);

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
            expect(screen.queryByLabelText("დერივაციის ტიპი")).not.toBeInTheDocument();
        });

        it("reports a loading problem while the tables are missing", () => {
            renderEditor("/derivationFormulaEdit", { withTables: false });

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it("loads the formula of the address", () => {
            renderEditor("/derivationFormulaEdit/7");

            expect(mocks.getOneDerivationFormulaById).toHaveBeenCalledTimes(1);
            expect(mocks.getOneDerivationFormulaById).toHaveBeenCalledWith(7);
        });
    });

    describe("a new formula", () => {
        it("shows an empty editor without deleting", () => {
            renderEditor("/derivationFormulaEdit");

            expect(screen.getByRole("heading", { name: "იქმნება ახალი დერივაციის ფორმულა" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ დერივაციის ფორმულის წაშლა" })).not.toBeInTheDocument();
            expect(typeSelect()).toHaveValue("0");
            expect(nameInput()).toHaveValue("");
            expect(result()).toHaveValue("");
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
            expect(mocks.getOneDerivationFormulaById).not.toHaveBeenCalled();
        });

        it("offers the derivation types that are not automatic", () => {
            renderEditor("/derivationFormulaEdit");

            expect(optionsOf(typeSelect())).toEqual([
                ["0", "აირჩიეთ დერივაციის ტიპი"],
                ["4", "ტიპი 4"],
                ["5", "ტიპი 5"],
            ]);
        });

        it("ignores a formula left in the store from an earlier edit", () => {
            renderEditor("/derivationFormulaEdit", { forEdit: formula7() });

            expect(typeSelect()).toHaveValue("0");
            expect(nameInput()).toHaveValue("");
            expect(result()).toHaveValue("");
        });

        it("shows the ranges of the chosen type with their default morphemes", async () => {
            renderEditor("/derivationFormulaEdit");

            await userEvent.setup().selectOptions(typeSelect(), "5");

            expect(screen.getByLabelText("1. რანგი 11")).toHaveValue("111");
            expect(screen.getByLabelText("2. რანგი 10")).toHaveValue("100");
            expect(screen.getByLabelText("3. რანგი 12")).toHaveValue("121");
            expect(screen.queryByLabelText("4. რანგი 13")).not.toBeInTheDocument();
            expect(result()).toHaveValue("ფუძე");
        });

        it("creates the formula with the chosen type, morphemes and name", async () => {
            const user = userEvent.setup();
            renderEditor("/derivationFormulaEdit");

            await user.selectOptions(typeSelect(), "5");
            await user.selectOptions(screen.getByLabelText("3. რანგი 12"), "120");
            await user.type(nameInput(), "ელ");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createDerivationFormula).toHaveBeenCalledWith({
                derivationFormulaFormData: {
                    derivationFormula: {
                        dfId: 0,
                        derivationTypeId: 5,
                        dfAutoNounInflection: false,
                        dfAutoPhoneticsType: null,
                        formulaName: "ელ",
                    },
                    morphemeIds: [100, 120],
                },
                navigate: expect.any(Function),
            });
            expect(mocks.updateDerivationFormula).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(["DerivationFormulasQuery"], tableNamesForLoad);
        });
    });

    describe("an existing formula", () => {
        it("fills the form when the formula is in the store before the page opens", () => {
            renderEditor("/derivationFormulaEdit/7", { forEdit: formula7() });

            expect(screen.getByRole("heading", { name: "დერივაციის ფორმულის რედაქტორი" })).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "ამ დერივაციის ფორმულის წაშლა" })).toBeInTheDocument();
            expect(typeSelect()).toHaveValue("5");
            expect(nameInput()).toHaveValue("სა-ელ");
            expect(result()).toHaveValue("სა-ფუძე-ელ");
            expect(screen.getByLabelText("1. რანგი 11")).toHaveValue("110");
            expect(screen.getByLabelText("2. რანგი 10")).toHaveValue("100");
            expect(screen.getByLabelText("3. რანგი 12")).toHaveValue("120");
            expect(mocks.getOneDerivationFormulaById).toHaveBeenCalledWith(7);
        });

        it("fills the form when the formula arrives", () => {
            const store = renderEditor("/derivationFormulaEdit/7");
            expect(screen.queryByLabelText("ფორმულის სახელი")).not.toBeInTheDocument();

            act(() => {
                store.dispatch(setDerivationFormulaForEdit(formula7()));
            });

            expect(nameInput()).toHaveValue("სა-ელ");
            expect(result()).toHaveValue("სა-ფუძე-ელ");
        });

        it("ignores a formula of another id left in the store", () => {
            const store = renderEditor("/derivationFormulaEdit/7", { forEdit: formula8() });

            expect(typeSelect()).toHaveValue("0");
            expect(nameInput()).toHaveValue("");
            expect(result()).toHaveValue("");

            act(() => {
                store.dispatch(setDerivationFormulaForEdit(formula7()));
            });

            expect(nameInput()).toHaveValue("სა-ელ");
        });

        it("loads and shows the other formula when the address moves to it", async () => {
            const store = renderEditor("/derivationFormulaEdit/7", { forEdit: formula7() });

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /derivationFormulaEdit/8" }));
            expect(mocks.getOneDerivationFormulaById).toHaveBeenLastCalledWith(8);
            act(() => {
                store.dispatch(setDerivationFormulaForEdit(formula8()));
            });

            expect(typeSelect()).toHaveValue("4");
            expect(nameInput()).toHaveValue("ძირეული");
            expect(result()).toHaveValue("ძირი");
            expect(screen.getByLabelText("1. რანგი 20")).toHaveValue("200");
            expect(screen.queryByLabelText("1. რანგი 11")).not.toBeInTheDocument();
        });

        it("starts an empty form without deleting when the address moves to a new formula", async () => {
            renderEditor("/derivationFormulaEdit/7", { forEdit: formula7() });

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /derivationFormulaEdit" }));

            expect(screen.getByRole("heading", { name: "იქმნება ახალი დერივაციის ფორმულა" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ დერივაციის ფორმულის წაშლა" })).not.toBeInTheDocument();
            expect(typeSelect()).toHaveValue("0");
            expect(nameInput()).toHaveValue("");
        });

        it("saves the formula as it was loaded, with no automatic phonetics type", async () => {
            renderEditor("/derivationFormulaEdit/7", { forEdit: formula7() });

            await userEvent.setup().click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateDerivationFormula).toHaveBeenCalledWith({
                derivationFormulaFormData: formula7(),
                navigate: expect.any(Function),
            });
            expect(mocks.createDerivationFormula).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(["DerivationFormulasQuery"], tableNamesForLoad);
        });

        it("saves the edited name and automatic phonetics type", async () => {
            const user = userEvent.setup();
            renderEditor("/derivationFormulaEdit/7", { forEdit: formula7() });

            await user.clear(nameInput());
            await user.type(nameInput(), "ახალი");
            await user.selectOptions(screen.getByLabelText("ავტომატური ფონეტიკური ტიპი"), "36");
            await user.click(screen.getByLabelText("სახელის ავტომატური ფლექსია"));
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateDerivationFormula).toHaveBeenCalledWith({
                derivationFormulaFormData: {
                    derivationFormula: {
                        ...formula7().derivationFormula,
                        formulaName: "ახალი",
                        dfAutoPhoneticsType: 36,
                        dfAutoNounInflection: true,
                    },
                    morphemeIds: [110, 100, 120],
                },
                navigate: expect.any(Function),
            });
        });

        it("deletes the formula of the address after the question", async () => {
            const user = userEvent.setup();
            renderEditor("/derivationFormulaEdit/7", { forEdit: formula7() });

            await user.click(screen.getByRole("button", { name: "ამ დერივაციის ფორმულის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(
                within(dialog).getByText('დარწმუნებული ხართ, რომ გსურთ წაშალოთ დერივაციის ფორმულა "სა-ელ"')
            ).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deleteDerivationFormula).toHaveBeenCalledWith({ dfId: 7, navigate: expect.any(Function) });
            expect(mocks.clearTables).toHaveBeenCalledWith(["DerivationFormulasQuery"], tableNamesForLoad);
        });
    });

    // until the refactoring of 2026-12 both changes built the new form and then dropped it
    describe("changing the type and the morphemes", () => {
        it("moves the formula to the ranges of the new derivation type", async () => {
            const user = userEvent.setup();
            renderEditor("/derivationFormulaEdit/7", { forEdit: formula7() });

            await user.selectOptions(typeSelect(), "4");

            expect(typeSelect()).toHaveValue("4");
            expect(screen.getByLabelText("1. რანგი 20")).toHaveValue("200");
            expect(screen.queryByLabelText("1. რანგი 11")).not.toBeInTheDocument();
            expect(result()).toHaveValue("ძირი");

            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateDerivationFormula).toHaveBeenCalledWith({
                derivationFormulaFormData: {
                    derivationFormula: { ...formula7().derivationFormula, derivationTypeId: 4 },
                    morphemeIds: [200],
                },
                navigate: expect.any(Function),
            });
        });

        it("puts the chosen morpheme into the result and the saved morphemes", async () => {
            const user = userEvent.setup();
            renderEditor("/derivationFormulaEdit/7", { forEdit: formula7() });

            // the empty prefix replaces სა
            await user.selectOptions(screen.getByLabelText("1. რანგი 11"), "111");

            expect(screen.getByLabelText("1. რანგი 11")).toHaveValue("111");
            expect(result()).toHaveValue("ფუძე-ელ");

            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateDerivationFormula).toHaveBeenCalledWith({
                derivationFormulaFormData: { ...formula7(), morphemeIds: [100, 120] },
                navigate: expect.any(Function),
            });
        });

        it("offers in a range only its morphemes allowed there", () => {
            renderEditor("/derivationFormulaEdit/7", { forEdit: formula7() });

            expect(optionsOf(screen.getByLabelText("1. რანგი 11"))).toEqual([
                ["110", "სა"],
                ["111", "∅"],
            ]);
            expect(optionsOf(screen.getByLabelText("2. რანგი 10"))).toEqual([["100", "ფუძე"]]);
        });
    });
});
