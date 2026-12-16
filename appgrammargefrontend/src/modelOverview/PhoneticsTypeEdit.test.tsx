//PhoneticsTypeEdit.test.tsx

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
import type { PhoneticsOption } from "../masterData/mdTypes";
import modelEditorPhoneticsTypesCrudReducer, {
    setPhoneticsTypeForEdit,
} from "../redux/slices/modelEditorPhoneticsTypesCrudSlice";
import PhoneticsTypeEdit from "./PhoneticsTypeEdit";
import type { PhoneticsTypeEditFormData } from "./PhoneticsTypeEditFormData";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    clearTables: vi.fn(),
    getOnePhoneticsTypeById: vi.fn(),
    createPhoneticsType: vi.fn(),
    updatePhoneticsType: vi.fn(),
    deletePhoneticsType: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { loadingPhoneticsType: false },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("../redux/api/modelEditorPhoneticsTypesCrudApi", () => ({
    useLazyGetOnePhoneticsTypeByIdQuery: () => [
        mocks.getOnePhoneticsTypeById,
        { isLoading: mocks.status.loadingPhoneticsType },
    ],
    useCreatePhoneticsTypeMutation: () => [mocks.createPhoneticsType, { isLoading: false }],
    useUpdatePhoneticsTypeMutation: () => [mocks.updatePhoneticsType, { isLoading: false }],
    useDeletePhoneticsTypeMutation: () => [mocks.deletePhoneticsType, { isLoading: false, isError: false }],
}));

// --- the model ---------------------------------------------------------------------------------------------------

const phoneticsOptions: PhoneticsOption[] = [
    { phoId: 3, phoName: "კვეცა" },
    { phoId: 4, phoName: "ჩანაცვლება" },
];

const tables = { PhoneticsOptions: phoneticsOptions };

const tableNamesForClear = ["PhoneticsTypes", "PhoneticsTypeProhibitions", "PhoneticsChanges"];

const dataType: DataTypeFfModel = {
    dtTable: "PhoneticsTypes",
    dtName: "ფონეტიკური ტიპები",
    dtNameNominative: "ფონეტიკური ტიპი",
    dtNameGenitive: "ფონეტიკური ტიპის",
    idFieldName: "phtId",
    keyFieldName: null,
    nameFieldName: "phtName",
    create: true,
    update: true,
    delete: true,
};

// type 36 with two options and one prohibition
function type36(): PhoneticsTypeEditFormData {
    return {
        phoneticsType: {
            phtId: 36,
            phtName: "ა/ე მონაცვლე",
            phtLastLetter: 1,
            phtDistance: 2,
            phtNote: "შენიშვნა 36",
            phtSlab: 1,
            phtSlabCount: 2,
        },
        phoneticsOptionIds: [4, 3],
        phoneticsTypeProhibitions: [
            {
                phtpId: 1,
                phtpProhOrd: 0,
                phtpProhId: 2,
                phtpOrient: 0,
                phtpStart: 0,
                phtpCount: 1,
                phtpObject: 1,
                phtpNew: null,
                phoneticsTypeId: 36,
            },
        ],
    };
}

// type 40 with one option and no prohibitions
function type40(): PhoneticsTypeEditFormData {
    return {
        phoneticsType: {
            phtId: 40,
            phtName: "კვეცადი",
            phtLastLetter: 2,
            phtDistance: 1,
            phtNote: "",
            phtSlab: 0,
            phtSlabCount: 0,
        },
        phoneticsOptionIds: [3],
        phoneticsTypeProhibitions: [],
    };
}

// --- rendering ---------------------------------------------------------------------------------------------------

const rootReducer = combineReducers({
    alertState: alertReducer,
    masterDataState: masterDataReducer,
    dataTypesState: dataTypesReducer,
    modelEditorPhoneticsTypesCrudState: modelEditorPhoneticsTypesCrudReducer,
});

interface StoreOptions {
    withTables?: boolean;
    mdWorkingOnLoad?: boolean;
    forEdit?: PhoneticsTypeEditFormData;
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
    if (forEdit) store.dispatch(setPhoneticsTypeForEdit(forEdit));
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
                    <Route path="/phoneticsTypeEdit/:phtId" element={<PhoneticsTypeEdit />} />
                    <Route path="/phoneticsTypeEdit" element={<PhoneticsTypeEdit />} />
                </Routes>
                <GoTo to="/phoneticsTypeEdit" />
                <GoTo to="/phoneticsTypeEdit/40" />
            </MemoryRouter>
        </Provider>
    );
    return store;
}

const nameInput = () => screen.getByLabelText("დასახელება");
const optionSelects = () => screen.queryAllByLabelText(/^ფონეტიკური ვარიანტი \d/);
const prohibitions = () => within(screen.getByRole("list")).queryAllByRole("listitem");

describe("PhoneticsTypeEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.status.loadingPhoneticsType = false;
    });

    describe("loading", () => {
        it("asks for the phonetics options", () => {
            renderEditor("/phoneticsTypeEdit");

            expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(["PhoneticsOptions"]);
        });

        it.each<[string, StoreOptions, boolean]>([
            ["the master data is", { mdWorkingOnLoad: true }, false],
            ["the phonetics type is", {}, true],
        ])("waits while %s loading", (_, options, loadingPhoneticsType) => {
            mocks.status.loadingPhoneticsType = loadingPhoneticsType;
            renderEditor("/phoneticsTypeEdit/36", options);

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
            expect(screen.queryByLabelText("დასახელება")).not.toBeInTheDocument();
        });

        it("reports a loading problem while the phonetics options are missing", () => {
            renderEditor("/phoneticsTypeEdit", { withTables: false });

            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it("loads the phonetics type of the address", () => {
            renderEditor("/phoneticsTypeEdit/36");

            expect(mocks.getOnePhoneticsTypeById).toHaveBeenCalledTimes(1);
            expect(mocks.getOnePhoneticsTypeById).toHaveBeenCalledWith(36);
        });
    });

    describe("a new phonetics type", () => {
        it("shows an empty editor without deleting", () => {
            renderEditor("/phoneticsTypeEdit");

            expect(screen.getByRole("heading", { name: "იქმნება ახალი ფონეტიკური ტიპი" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ ფონეტიკური ტიპის წაშლა" })).not.toBeInTheDocument();
            expect(nameInput()).toHaveValue("");
            expect(screen.getByLabelText("ბოლო ბგერა")).toHaveValue("2");
            expect(screen.getByLabelText("დისტანცია")).toHaveValue(1);
            expect(optionSelects()).toEqual([]);
            expect(prohibitions()).toEqual([]);
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
            expect(mocks.getOnePhoneticsTypeById).not.toHaveBeenCalled();
        });

        it("ignores a phonetics type left in the store from an earlier edit", () => {
            renderEditor("/phoneticsTypeEdit", { forEdit: type36() });

            expect(nameInput()).toHaveValue("");
            expect(optionSelects()).toEqual([]);
        });

        it("creates the phonetics type with its name and an added option", async () => {
            const user = userEvent.setup();
            renderEditor("/phoneticsTypeEdit");

            await user.type(nameInput(), "ახალი ტიპი");
            // the first plus button adds an option, the second one a prohibition
            await user.click(screen.getAllByRole("button", { name: "" })[0]);
            await user.selectOptions(screen.getByLabelText("ფონეტიკური ვარიანტი 1"), "3");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createPhoneticsType).toHaveBeenCalledWith({
                phoneticsTypeEditFormData: {
                    phoneticsType: {
                        phtId: 0,
                        phtName: "ახალი ტიპი",
                        phtLastLetter: 2,
                        phtDistance: 1,
                        phtNote: "",
                        phtSlab: 0,
                        phtSlabCount: 0,
                    },
                    phoneticsOptionIds: [3],
                    phoneticsTypeProhibitions: [],
                },
                navigate: expect.any(Function),
            });
            expect(mocks.updatePhoneticsType).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(tableNamesForClear, ["PhoneticsOptions"]);
        });
    });

    describe("an existing phonetics type", () => {
        it("fills the form when the phonetics type is in the store before the page opens", () => {
            renderEditor("/phoneticsTypeEdit/36", { forEdit: type36() });

            expect(screen.getByRole("heading", { name: "ფონეტიკური ტიპის რედაქტორი" })).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "ამ ფონეტიკური ტიპის წაშლა" })).toBeInTheDocument();
            expect(nameInput()).toHaveValue("ა/ე მონაცვლე");
            expect(screen.getByLabelText("ბოლო ბგერა")).toHaveValue("1");
            expect(screen.getByLabelText("დისტანცია")).toHaveValue(2);
            expect(screen.getByLabelText("შენიშვნა")).toHaveValue("შენიშვნა 36");
            expect(screen.getByLabelText("მარცვალების")).toHaveValue("1");
            expect(screen.getByLabelText("რაოდენობა")).toHaveValue(2);
            expect(optionSelects().map((select) => (select as HTMLSelectElement).value)).toEqual(["4", "3"]);
            expect(prohibitions()).toHaveLength(1);
            expect(mocks.getOnePhoneticsTypeById).toHaveBeenCalledWith(36);
        });

        it("shows the prohibitions in their order", () => {
            const withTwo = type36();
            withTwo.phoneticsTypeProhibitions = [
                { ...withTwo.phoneticsTypeProhibitions[0], phtpId: 2, phtpProhOrd: 1, phtpProhId: 0, phtpNew: "ა" },
                withTwo.phoneticsTypeProhibitions[0],
            ];
            renderEditor("/phoneticsTypeEdit/36", { forEdit: withTwo });

            expect(prohibitions()).toHaveLength(2);
        });

        it("fills the form when the phonetics type arrives", () => {
            const store = renderEditor("/phoneticsTypeEdit/36");
            expect(screen.queryByLabelText("დასახელება")).not.toBeInTheDocument();

            act(() => {
                store.dispatch(setPhoneticsTypeForEdit(type36()));
            });

            expect(nameInput()).toHaveValue("ა/ე მონაცვლე");
        });

        it("ignores a phonetics type of another id left in the store", () => {
            const store = renderEditor("/phoneticsTypeEdit/36", { forEdit: type40() });

            expect(nameInput()).toHaveValue("");
            expect(optionSelects()).toEqual([]);

            act(() => {
                store.dispatch(setPhoneticsTypeForEdit(type36()));
            });

            expect(nameInput()).toHaveValue("ა/ე მონაცვლე");
        });

        it("loads and shows the other phonetics type when the address moves to it", async () => {
            const store = renderEditor("/phoneticsTypeEdit/36", { forEdit: type36() });

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /phoneticsTypeEdit/40" }));
            expect(mocks.getOnePhoneticsTypeById).toHaveBeenLastCalledWith(40);
            act(() => {
                store.dispatch(setPhoneticsTypeForEdit(type40()));
            });

            expect(nameInput()).toHaveValue("კვეცადი");
            expect(optionSelects().map((select) => (select as HTMLSelectElement).value)).toEqual(["3"]);
            expect(prohibitions()).toEqual([]);
        });

        it("starts an empty form without deleting when the address moves to a new phonetics type", async () => {
            renderEditor("/phoneticsTypeEdit/36", { forEdit: type36() });

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /phoneticsTypeEdit" }));

            expect(screen.getByRole("heading", { name: "იქმნება ახალი ფონეტიკური ტიპი" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ ფონეტიკური ტიპის წაშლა" })).not.toBeInTheDocument();
            expect(nameInput()).toHaveValue("");
            expect(optionSelects()).toEqual([]);
        });

        it("saves the phonetics type as it was loaded", async () => {
            renderEditor("/phoneticsTypeEdit/36", { forEdit: type36() });

            await userEvent.setup().click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updatePhoneticsType).toHaveBeenCalledWith({
                phoneticsTypeEditFormData: type36(),
                navigate: expect.any(Function),
            });
            expect(mocks.createPhoneticsType).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(tableNamesForClear, ["PhoneticsOptions"]);
        });

        it("saves the changed name and option", async () => {
            const user = userEvent.setup();
            renderEditor("/phoneticsTypeEdit/36", { forEdit: type36() });

            await user.clear(nameInput());
            await user.type(nameInput(), "ე/ი მონაცვლე");
            await user.selectOptions(screen.getByLabelText("ფონეტიკური ვარიანტი 2"), "4");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updatePhoneticsType).toHaveBeenCalledWith({
                phoneticsTypeEditFormData: {
                    ...type36(),
                    phoneticsType: { ...type36().phoneticsType, phtName: "ე/ი მონაცვლე" },
                    phoneticsOptionIds: [4, 4],
                },
                navigate: expect.any(Function),
            });
        });

        it("deletes the phonetics type of the address after the question", async () => {
            const user = userEvent.setup();
            renderEditor("/phoneticsTypeEdit/36", { forEdit: type36() });

            await user.click(screen.getByRole("button", { name: "ამ ფონეტიკური ტიპის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(
                within(dialog).getByText('დარწმუნებული ხართ, რომ გსურთ წაშალოთ ფონეტიკური ტიპი "ა/ე მონაცვლე"')
            ).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deletePhoneticsType).toHaveBeenCalledWith({ phtId: 36, navigate: expect.any(Function) });
            expect(mocks.clearTables).toHaveBeenCalledWith(tableNamesForClear, ["PhoneticsOptions"]);
        });
    });
});
