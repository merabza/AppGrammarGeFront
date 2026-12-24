//MorphemeEdit.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type MultiCombEditor from "../appcarcass/editorParts/MultiCombEditor";
import alertReducer from "../appcarcass/redux/slices/alertSlice";
import dataTypesReducer, { setDataTypes } from "../appcarcass/redux/slices/dataTypesSlice";
import masterDataReducer, { setMultipleTableData } from "../appcarcass/redux/slices/masterdataSlice";
import type { DataTypeFfModel } from "../appcarcass/redux/types/dataTypesTypes";
import type {
    Morpheme,
    MorphemeRange,
    PhoneticsChangeModel,
    PhoneticsChangeQueryModel,
    PhoneticsOption,
    PhoneticsType,
} from "../masterData/mdTypes";
import modelEditorMorphemesCrudReducer, { setMorphemeForEdit } from "../redux/slices/modelEditorMorphemesCrudSlice";
import { morphemeRangeTables } from "../testUtils/morphemeRangeTables";
import MorphemeEdit from "./MorphemeEdit";
import type { MorphemeEditFormData } from "./MorphemeEditFormData";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    clearTables: vi.fn(),
    getOneMorphemeById: vi.fn(),
    createMorpheme: vi.fn(),
    updateMorpheme: vi.fn(),
    deleteMorpheme: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { loadingMorpheme: false },
    // the props the page gave the replaced phonetics changes' editor last
    multiComb: undefined as unknown,
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("../redux/api/modelEditorMorphemesCrudApi", () => ({
    useLazyGetOneMorphemeByIdQuery: () => [mocks.getOneMorphemeById, { isLoading: mocks.status.loadingMorpheme }],
    useCreateMorphemeMutation: () => [mocks.createMorpheme, { isLoading: false }],
    useUpdateMorphemeMutation: () => [mocks.updateMorpheme, { isLoading: false }],
    useDeleteMorphemeMutation: () => [mocks.deleteMorpheme, { isLoading: false, isError: false }],
}));
// the phonetics changes' editor is replaced: the tests read the props the page gives it
vi.mock("../appcarcass/editorParts/MultiCombEditor", () => ({
    default: (props: unknown) => {
        mocks.multiComb = props;
        return <div>ფონეტიკური შესაძლებლობების რედაქტორი</div>;
    },
}));

const multiCombProps = () => mocks.multiComb as ComponentProps<typeof MultiCombEditor>;

// --- the model ---------------------------------------------------------------------------------------------------

const phoneticsTypes: PhoneticsType[] = [
    { phtId: 36, phtName: "ა/ე მონაცვლე", phtLastLetter: 2, phtDistance: 1, phtNote: null, phtSlab: 0, phtSlabCount: 0 },
    { phtId: 40, phtName: "კვეცადი", phtLastLetter: 2, phtDistance: 1, phtNote: null, phtSlab: 0, phtSlabCount: 0 },
];

function range(mrId: number): MorphemeRange {
    return {
        mrId,
        mrKey: `range${mrId}`,
        morphemeRangeNameId: mrId,
        mrName: `რანგი ${mrId}`,
        morphemeGroupId: 1,
        mrPosition: mrId,
        mrBaseNom: null,
        mrBaseRequired: false,
        mrSelectable: true,
        mrInflectionSelectable: false,
        mrVerbCompositionSelectable: false,
        minNom: 0,
        maxNom: 0,
    };
}

const morphemeRanges = [range(11), range(12)];

function morpheme(mrpId: number, morphemeRangeId: number, mrpNom: number, mrpName: string): Morpheme {
    return { mrpId, morphemeRangeId, mrpNom, mrpName, mrpMorpheme: mrpName, phoneticsTypeId: null };
}

const morphemesQuery = [
    morpheme(110, 11, -1, "სა"),
    morpheme(113, 11, 2, "სე"),
    morpheme(111, 11, 0, "∅"),
    morpheme(112, 11, 1, "სი"),
    morpheme(120, 12, 1, "ელ"),
];

// type 36 has two options (in the order 4, 3) and one change without an option; type 40 has one option
const phoneticsChanges: PhoneticsChangeModel[] = [
    { phcId: 1, phoneticsTypeId: 36, phoneticsOptionId: 3, phoneticsTypeByOptionSequentialNumber: 2 },
    { phcId: 2, phoneticsTypeId: 36, phoneticsOptionId: 4, phoneticsTypeByOptionSequentialNumber: 1 },
    { phcId: 3, phoneticsTypeId: 36, phoneticsOptionId: null, phoneticsTypeByOptionSequentialNumber: 0 },
    { phcId: 4, phoneticsTypeId: 40, phoneticsOptionId: 5, phoneticsTypeByOptionSequentialNumber: 1 },
];

const phoneticsChangesQuery: PhoneticsChangeQueryModel[] = [
    { phcId: 1, phcName: "კვეცა", onlyPhoneticsType: false },
    { phcId: 2, phcName: "მხოლოდ ტიპის", onlyPhoneticsType: true },
    { phcId: 4, phcName: "დაკარგვა", onlyPhoneticsType: false },
];

const phoneticsOptions: PhoneticsOption[] = [
    { phoId: 3, phoName: "კვეცა" },
    { phoId: 4, phoName: "ჩანაცვლება" },
    { phoId: 5, phoName: "დაკარგვა" },
];

const tables = {
    PhoneticsTypes: phoneticsTypes,
    ...morphemeRangeTables(morphemeRanges),
    MorphemesQuery: morphemesQuery,
    PhoneticsChanges: phoneticsChanges,
    PhoneticsChangesQuery: phoneticsChangesQuery,
    PhoneticsOptions: phoneticsOptions,
};

const tableNamesForLoad = [
    "PhoneticsTypes",
    "MorphemeRanges",
    "MorphemeRangeNames",
    "MorphemesQuery",
    "PhoneticsChanges",
    "PhoneticsChangesQuery",
    "PhoneticsOptions",
];

const tableNamesForClear = ["Morphemes", "MorphPhoneticsOption", "MorphPhoneticsOccasion", "MorphemesQuery"];

const dataType: DataTypeFfModel = {
    dtTable: "Morphemes",
    dtName: "მორფემები",
    dtNameNominative: "მორფემა",
    dtNameGenitive: "მორფემის",
    idFieldName: "mrpId",
    keyFieldName: null,
    nameFieldName: "mrpMorpheme",
    create: true,
    update: true,
    delete: true,
};

// morpheme 112 of phonetics type 36, with its two phonetic variants
function morpheme112(): MorphemeEditFormData {
    return {
        morpheme: { mrpId: 112, morphemeRangeId: 11, mrpNom: 1, mrpName: "სი", mrpMorpheme: "სი", phoneticsTypeId: 36, morphemeRangeNameId: 12 },
        phoneticsChangesLength: 2,
        phoneticsOptionMorphemeIds: [113, 111],
        morphemeOccasionPhoneticsChangeIds: [1],
    };
}

// morpheme 120 without a phonetics type
function morpheme120(): MorphemeEditFormData {
    return {
        morpheme: { mrpId: 120, morphemeRangeId: 12, mrpNom: 1, mrpName: "ელ", mrpMorpheme: "ელ", phoneticsTypeId: null, morphemeRangeNameId: null },
        phoneticsChangesLength: 0,
        phoneticsOptionMorphemeIds: [],
        morphemeOccasionPhoneticsChangeIds: [],
    };
}

// --- rendering ---------------------------------------------------------------------------------------------------

const rootReducer = combineReducers({
    alertState: alertReducer,
    masterDataState: masterDataReducer,
    dataTypesState: dataTypesReducer,
    modelEditorMorphemesCrudState: modelEditorMorphemesCrudReducer,
});

interface StoreOptions {
    withTables?: boolean;
    mdWorkingOnLoad?: boolean;
    forEdit?: MorphemeEditFormData;
}

function createStore({ withTables = true, mdWorkingOnLoad = false, forEdit }: StoreOptions) {
    const initial = rootReducer(undefined, { type: "@@test/init" });
    const store = configureStore({
        reducer: rootReducer,
        preloadedState: { ...initial, masterDataState: { ...initial.masterDataState, mdWorkingOnLoad } },
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
    store.dispatch(setDataTypes([dataType]));
    if (withTables) deliverTables(store);
    if (forEdit) store.dispatch(setMorphemeForEdit(forEdit));
    return store;
}

type Store = ReturnType<typeof createStore>;

function deliverTables(store: Pick<Store, "dispatch">) {
    store.dispatch(setMultipleTableData({ realyNeedTables: Object.keys(tables), tablesData: tables }));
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
                    <Route path="/morphemeEdit/:mrpId" element={<MorphemeEdit />} />
                    <Route path="/morphemeEdit" element={<MorphemeEdit />} />
                </Routes>
                <GoTo to="/morphemeEdit" />
                <GoTo to="/morphemeEdit/120" />
            </MemoryRouter>
        </Provider>
    );
    return store;
}

const rangeSelect = () => screen.getByLabelText("რანგი");
const morphemeInput = () => screen.getByLabelText("მორფემა");
const nameSelect = () => screen.getByLabelText("საკუთარი სახელი");
const typeSelect = () => screen.getByLabelText("ფონეტიკური ტიპი");
const variantSelects = () => screen.queryAllByLabelText(/^ვარიანტი /);

function optionsOf(select: HTMLElement) {
    return within(select)
        .getAllByRole("option")
        .map((option) => [option.getAttribute("value"), option.textContent]);
}

describe("MorphemeEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.status.loadingMorpheme = false;
        mocks.multiComb = undefined;
    });

    describe("loading", () => {
        it("asks for the tables it needs", () => {
            renderEditor("/morphemeEdit");

            expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(tableNamesForLoad);
        });

        it.each<[string, StoreOptions, boolean]>([
            ["the master data is", { mdWorkingOnLoad: true }, false],
            ["the morpheme is", {}, true],
        ])("waits while %s loading", (_, options, loadingMorpheme) => {
            mocks.status.loadingMorpheme = loadingMorpheme;
            renderEditor("/morphemeEdit/112", options);

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
            expect(screen.queryByLabelText("მორფემა")).not.toBeInTheDocument();
        });

        it("reports a loading problem while the tables are missing", () => {
            renderEditor("/morphemeEdit", { withTables: false });

            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it("loads the morpheme of the address", () => {
            renderEditor("/morphemeEdit/112");

            expect(mocks.getOneMorphemeById).toHaveBeenCalledTimes(1);
            expect(mocks.getOneMorphemeById).toHaveBeenCalledWith(112);
        });
    });

    describe("a new morpheme", () => {
        it("shows an empty editor without deleting", () => {
            renderEditor("/morphemeEdit");

            expect(screen.getByRole("heading", { name: "იქმნება ახალი მორფემა" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ მორფემის წაშლა" })).not.toBeInTheDocument();
            expect(rangeSelect()).toHaveValue("0");
            expect(morphemeInput()).toHaveValue("");
            expect(typeSelect()).toHaveValue("0");
            expect(variantSelects()).toEqual([]);
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
            expect(mocks.getOneMorphemeById).not.toHaveBeenCalled();
        });

        it("ignores a morpheme left in the store from an earlier edit", () => {
            renderEditor("/morphemeEdit", { forEdit: morpheme112() });

            expect(rangeSelect()).toHaveValue("0");
            expect(morphemeInput()).toHaveValue("");
            expect(typeSelect()).toHaveValue("0");
        });

        it("lists the ranges by key and name", () => {
            renderEditor("/morphemeEdit");

            expect(optionsOf(rangeSelect())).toEqual([
                ["0", "აირჩიეთ რანგი"],
                ["11", "range11-რანგი 11"],
                ["12", "range12-რანგი 12"],
            ]);
        });

        it("offers the name of the range or one of the range names as the own name", () => {
            renderEditor("/morphemeEdit");

            expect(nameSelect()).toHaveValue("0");
            expect(optionsOf(nameSelect())).toEqual([
                ["0", "რანგის სახელი"],
                ["11", "რანგი 11"],
                ["12", "რანგი 12"],
            ]);
        });

        it("creates the morpheme with the chosen range and text", async () => {
            const user = userEvent.setup();
            renderEditor("/morphemeEdit");

            await user.selectOptions(rangeSelect(), "12");
            await user.type(morphemeInput(), "ობ");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createMorpheme).toHaveBeenCalledWith({
                morphemeEditFormData: {
                    morpheme: { mrpId: 0, morphemeRangeId: 12, mrpNom: 0, mrpMorpheme: "ობ", phoneticsTypeId: null, morphemeRangeNameId: null },
                    phoneticsChangesLength: 0,
                    phoneticsOptionMorphemeIds: [],
                    morphemeOccasionPhoneticsChangeIds: [],
                },
                navigate: expect.any(Function),
            });
            expect(mocks.updateMorpheme).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(tableNamesForClear, tableNamesForLoad);
        });
    });

    describe("an existing morpheme", () => {
        it("fills the form when the morpheme is in the store before the page opens", () => {
            renderEditor("/morphemeEdit/112", { forEdit: morpheme112() });

            expect(screen.getByRole("heading", { name: "მორფემის რედაქტორი" })).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "ამ მორფემის წაშლა" })).toBeInTheDocument();
            expect(rangeSelect()).toHaveValue("11");
            expect(screen.getByLabelText("რიგითი ნომერი")).toHaveValue(1);
            expect(morphemeInput()).toHaveValue("სი");
            expect(typeSelect()).toHaveValue("36");
            expect(mocks.getOneMorphemeById).toHaveBeenCalledWith(112);
        });

        it("shows the phonetic variants of the type in their order with the other morphemes of the range", () => {
            renderEditor("/morphemeEdit/112", { forEdit: morpheme112() });

            const [first, second] = variantSelects();
            expect(variantSelects()).toHaveLength(2);
            expect(screen.getByLabelText("ვარიანტი 1. ჩანაცვლება")).toBe(first);
            expect(screen.getByLabelText("ვარიანტი 2. კვეცა")).toBe(second);
            expect(first).toHaveValue("113");
            expect(second).toHaveValue("111");
            // without the morpheme itself and the ones with a negative number, by number
            expect(optionsOf(first)).toEqual([
                ["0", "აირჩიეთ მორფემა"],
                ["111", "∅"],
                ["113", "სე"],
            ]);
        });

        it("gives the phonetics changes' editor the morpheme's changes without the type-only ones", () => {
            renderEditor("/morphemeEdit/112", { forEdit: morpheme112() });

            const multiComb = multiCombProps();
            expect(multiComb.controlGroupId).toBe("morphemeOccasionPhoneticsChangeIds");
            expect(multiComb.IntValueList).toEqual([1]);
            expect(multiComb.dataMember).toEqual([phoneticsChangesQuery[0], phoneticsChangesQuery[2]]);
        });

        it("fills the form when the morpheme arrives", () => {
            const store = renderEditor("/morphemeEdit/112");
            expect(screen.queryByLabelText("მორფემა")).not.toBeInTheDocument();

            act(() => {
                store.dispatch(setMorphemeForEdit(morpheme112()));
            });

            expect(morphemeInput()).toHaveValue("სი");
            expect(typeSelect()).toHaveValue("36");
        });

        it("fills the form when the tables arrive after the morpheme", () => {
            const store = renderEditor("/morphemeEdit/112", { withTables: false, forEdit: morpheme112() });

            act(() => deliverTables(store));

            expect(morphemeInput()).toHaveValue("სი");
            expect(variantSelects()).toHaveLength(2);
        });

        it("ignores a morpheme of another id left in the store", () => {
            const store = renderEditor("/morphemeEdit/112", { forEdit: morpheme120() });

            expect(morphemeInput()).toHaveValue("");
            expect(rangeSelect()).toHaveValue("0");

            act(() => {
                store.dispatch(setMorphemeForEdit(morpheme112()));
            });

            expect(morphemeInput()).toHaveValue("სი");
        });

        it("loads and shows the other morpheme when the address moves to it", async () => {
            const store = renderEditor("/morphemeEdit/112", { forEdit: morpheme112() });

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /morphemeEdit/120" }));
            expect(mocks.getOneMorphemeById).toHaveBeenLastCalledWith(120);
            act(() => {
                store.dispatch(setMorphemeForEdit(morpheme120()));
            });

            expect(rangeSelect()).toHaveValue("12");
            expect(morphemeInput()).toHaveValue("ელ");
            expect(typeSelect()).toHaveValue("0");
            expect(variantSelects()).toEqual([]);
        });

        it("starts an empty form without deleting when the address moves to a new morpheme", async () => {
            renderEditor("/morphemeEdit/112", { forEdit: morpheme112() });

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /morphemeEdit" }));

            expect(screen.getByRole("heading", { name: "იქმნება ახალი მორფემა" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ მორფემის წაშლა" })).not.toBeInTheDocument();
            expect(morphemeInput()).toHaveValue("");
            expect(variantSelects()).toEqual([]);
        });

        it("saves the morpheme as it was loaded", async () => {
            renderEditor("/morphemeEdit/112", { forEdit: morpheme112() });

            await userEvent.setup().click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateMorpheme).toHaveBeenCalledWith({
                morphemeEditFormData: morpheme112(),
                navigate: expect.any(Function),
            });
            expect(mocks.createMorpheme).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(tableNamesForClear, tableNamesForLoad);
        });

        it.each([
            ["another own name", "11", 11],
            ["the name of its range again", "0", null],
        ])("saves the morpheme with %s", async (_, option, morphemeRangeNameId) => {
            const user = userEvent.setup();
            renderEditor("/morphemeEdit/112", { forEdit: morpheme112() });
            expect(nameSelect()).toHaveValue("12");

            await user.selectOptions(nameSelect(), option);
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateMorpheme).toHaveBeenCalledWith({
                morphemeEditFormData: {
                    ...morpheme112(),
                    morpheme: { ...morpheme112().morpheme, morphemeRangeNameId },
                },
                navigate: expect.any(Function),
            });
        });

        it("saves a morpheme without a phonetics type with no type", async () => {
            renderEditor("/morphemeEdit/120", { forEdit: morpheme120() });

            await userEvent.setup().click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateMorpheme).toHaveBeenCalledWith({
                morphemeEditFormData: morpheme120(),
                navigate: expect.any(Function),
            });
        });

        it("asks for the variants of a newly chosen phonetics type before saving", async () => {
            const user = userEvent.setup();
            renderEditor("/morphemeEdit/112", { forEdit: morpheme112() });

            await user.selectOptions(typeSelect(), "40");

            expect(variantSelects()).toHaveLength(1);
            expect(screen.getByLabelText("ვარიანტი 1. დაკარგვა")).toHaveValue("113");

            await user.selectOptions(screen.getByLabelText("ვარიანტი 1. დაკარგვა"), "111");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateMorpheme).toHaveBeenCalledWith({
                morphemeEditFormData: {
                    ...morpheme112(),
                    morpheme: { ...morpheme112().morpheme, phoneticsTypeId: 40 },
                    phoneticsChangesLength: 1,
                    phoneticsOptionMorphemeIds: [111],
                },
                navigate: expect.any(Function),
            });
        });

        it("cannot be saved before the new variants are chosen", async () => {
            renderEditor("/morphemeEdit/120", { forEdit: morpheme120() });

            await userEvent.setup().selectOptions(typeSelect(), "36");

            expect(variantSelects().map((select) => (select as HTMLSelectElement).value)).toEqual(["0", "0"]);
            expect(screen.getByRole("button", { name: "შენახვა" })).toBeDisabled();
        });

        it("deletes the morpheme of the address after the question", async () => {
            const user = userEvent.setup();
            renderEditor("/morphemeEdit/112", { forEdit: morpheme112() });

            await user.click(screen.getByRole("button", { name: "ამ მორფემის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(within(dialog).getByText('დარწმუნებული ხართ, რომ გსურთ წაშალოთ მორფემა "სი"')).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deleteMorpheme).toHaveBeenCalledWith({ mrpId: 112, navigate: expect.any(Function) });
            expect(mocks.clearTables).toHaveBeenCalledWith(tableNamesForClear, tableNamesForLoad);
        });
    });
});
