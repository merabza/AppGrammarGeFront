//PhoneticsOptionEdit.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import alertReducer from "../appcarcass/redux/slices/alertSlice";
import dataTypesReducer, { setDataTypes } from "../appcarcass/redux/slices/dataTypesSlice";
import masterDataReducer from "../appcarcass/redux/slices/masterdataSlice";
import type { DataTypeFfModel } from "../appcarcass/redux/types/dataTypesTypes";
import modelEditorPhoneticsOptionsCrudReducer, {
    setPhoneticsOptionForEdit,
} from "../redux/slices/modelEditorPhoneticsOptionsCrudSlice";
import PhoneticsOptionEdit from "./PhoneticsOptionEdit";
import type { PhoneticsOptionEditFormData } from "./PhoneticsOptionEditFormData";

const mocks = vi.hoisted(() => ({
    clearTables: vi.fn(),
    getDataTypes: vi.fn(),
    getOnePhoneticsOptionById: vi.fn(),
    createPhoneticsOption: vi.fn(),
    updatePhoneticsOption: vi.fn(),
    deletePhoneticsOption: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { loadingPhoneticsOption: false, loadingDataTypes: false },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("../appcarcass/redux/api/dataTypesApi", () => ({
    useLazyGetDataTypesQuery: () => [mocks.getDataTypes, { isLoading: mocks.status.loadingDataTypes }],
}));
vi.mock("../redux/api/modelEditorPhoneticsOptionsCrudApi", () => ({
    useLazyGetOnePhoneticsOptionByIdQuery: () => [
        mocks.getOnePhoneticsOptionById,
        { isLoading: mocks.status.loadingPhoneticsOption },
    ],
    useCreatePhoneticsOptionMutation: () => [mocks.createPhoneticsOption, { isLoading: false }],
    useUpdatePhoneticsOptionMutation: () => [mocks.updatePhoneticsOption, { isLoading: false }],
    useDeletePhoneticsOptionMutation: () => [mocks.deletePhoneticsOption, { isLoading: false, isError: false }],
}));

// --- the model ---------------------------------------------------------------------------------------------------

const tableNamesForClear = ["PhoneticsOptions", "PhoneticsOptionDetails"];

const dataType: DataTypeFfModel = {
    dtTable: "PhoneticsOptions",
    dtName: "ფონეტიკური ვარიანტები",
    dtNameNominative: "ფონეტიკური ვარიანტი",
    dtNameGenitive: "ფონეტიკური ვარიანტის",
    idFieldName: "phoId",
    keyFieldName: null,
    nameFieldName: "phoName",
    create: true,
    update: true,
    delete: true,
};

// option 3: the last vowel is lost
function option3(): PhoneticsOptionEditFormData {
    return {
        phoneticsOption: { phoId: 3, phoName: "ბოლო ხმოვნის კვეცა" },
        phoneticsOptionDetails: [
            {
                phodId: 31,
                phoneticsOptionId: 3,
                phodActOrd: 0,
                phodActId: 0,
                phodOrient: 0,
                phodStart: 0,
                phodCount: 1,
                phodObject: 1,
                phodNew: null,
            },
        ],
    };
}

// option 4: ი appears at the end
function option4(): PhoneticsOptionEditFormData {
    return {
        phoneticsOption: { phoId: 4, phoName: "ი-ს დართვა" },
        phoneticsOptionDetails: [
            {
                phodId: 41,
                phoneticsOptionId: 4,
                phodActOrd: 0,
                phodActId: 1,
                phodOrient: 0,
                phodStart: 0,
                phodCount: 1,
                phodObject: 0,
                phodNew: "ი",
            },
        ],
    };
}

// --- rendering ---------------------------------------------------------------------------------------------------

const rootReducer = combineReducers({
    alertState: alertReducer,
    masterDataState: masterDataReducer,
    dataTypesState: dataTypesReducer,
    modelEditorPhoneticsOptionsCrudState: modelEditorPhoneticsOptionsCrudReducer,
});

interface StoreOptions {
    withDataTypes?: boolean;
    mdWorkingOnLoad?: boolean;
    forEdit?: PhoneticsOptionEditFormData;
}

function createStore({ withDataTypes = true, mdWorkingOnLoad = false, forEdit }: StoreOptions) {
    const initial = rootReducer(undefined, { type: "@@test/init" });
    const store = configureStore({
        reducer: rootReducer,
        preloadedState: { ...initial, masterDataState: { ...initial.masterDataState, mdWorkingOnLoad } },
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
    if (withDataTypes) store.dispatch(setDataTypes([dataType]));
    if (forEdit) store.dispatch(setPhoneticsOptionForEdit(forEdit));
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
                    <Route path="/phoneticsOptionEdit/:phoId" element={<PhoneticsOptionEdit />} />
                    <Route path="/phoneticsOptionEdit" element={<PhoneticsOptionEdit />} />
                </Routes>
                <GoTo to="/phoneticsOptionEdit" />
                <GoTo to="/phoneticsOptionEdit/4" />
            </MemoryRouter>
        </Provider>
    );
    return store;
}

const nameInput = () => screen.getByLabelText("დასახელება");
const details = () => within(screen.getByRole("list")).queryAllByRole("listitem");

describe("PhoneticsOptionEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.status.loadingPhoneticsOption = false;
        mocks.status.loadingDataTypes = false;
    });

    describe("loading", () => {
        it("loads the data types when they are not there yet", () => {
            renderEditor("/phoneticsOptionEdit", { withDataTypes: false });

            expect(mocks.getDataTypes).toHaveBeenCalledTimes(1);
            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it("does not load the data types again", () => {
            renderEditor("/phoneticsOptionEdit");

            expect(mocks.getDataTypes).not.toHaveBeenCalled();
        });

        it.each<[string, StoreOptions, Partial<typeof mocks.status>]>([
            ["the master data is", { mdWorkingOnLoad: true }, {}],
            ["the data types are", {}, { loadingDataTypes: true }],
            ["the phonetics option is", {}, { loadingPhoneticsOption: true }],
        ])("waits while %s loading", (_, options, status) => {
            Object.assign(mocks.status, status);
            renderEditor("/phoneticsOptionEdit/3", options);

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
            expect(screen.queryByLabelText("დასახელება")).not.toBeInTheDocument();
        });

        it("loads the phonetics option of the address", () => {
            renderEditor("/phoneticsOptionEdit/3");

            expect(mocks.getOnePhoneticsOptionById).toHaveBeenCalledTimes(1);
            expect(mocks.getOnePhoneticsOptionById).toHaveBeenCalledWith(3);
            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });
    });

    describe("a new phonetics option", () => {
        it("shows an empty editor without deleting", () => {
            renderEditor("/phoneticsOptionEdit");

            expect(screen.getByRole("heading", { name: "იქმნება ახალი ფონეტიკური ვარიანტი" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ ფონეტიკური ვარიანტის წაშლა" })).not.toBeInTheDocument();
            expect(nameInput()).toHaveValue("");
            expect(details()).toEqual([]);
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
            expect(mocks.getOnePhoneticsOptionById).not.toHaveBeenCalled();
        });

        it("ignores a phonetics option left in the store from an earlier edit", () => {
            renderEditor("/phoneticsOptionEdit", { forEdit: option3() });

            expect(nameInput()).toHaveValue("");
            expect(details()).toEqual([]);
        });

        it("creates the phonetics option with its name and an added detail", async () => {
            const user = userEvent.setup();
            renderEditor("/phoneticsOptionEdit");

            await user.type(nameInput(), "ა-ს კვეცა");
            // the plus button adds a detail and opens it
            await user.click(screen.getByRole("button", { name: "" }));
            expect(details()).toHaveLength(1);
            await user.type(screen.getByLabelText("სიმბოლოები"), "ა");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createPhoneticsOption).toHaveBeenCalledWith({
                phoneticsOptionEditFormData: {
                    phoneticsOption: { phoId: 0, phoName: "ა-ს კვეცა" },
                    phoneticsOptionDetails: [
                        {
                            phodId: 0,
                            phodActOrd: 1,
                            phodActId: 0,
                            phodOrient: 0,
                            phodStart: 0,
                            phodCount: 1,
                            phodObject: 0,
                            phodNew: "ა",
                        },
                    ],
                },
                navigate: expect.any(Function),
            });
            expect(mocks.updatePhoneticsOption).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(tableNamesForClear, null);
        });
    });

    describe("an existing phonetics option", () => {
        it("fills the form when the phonetics option is in the store before the page opens", () => {
            renderEditor("/phoneticsOptionEdit/3", { forEdit: option3() });

            expect(screen.getByRole("heading", { name: "ფონეტიკური ვარიანტის რედაქტორი" })).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "ამ ფონეტიკური ვარიანტის წაშლა" })).toBeInTheDocument();
            expect(nameInput()).toHaveValue("ბოლო ხმოვნის კვეცა");
            expect(details()).toHaveLength(1);
            expect(mocks.getOnePhoneticsOptionById).toHaveBeenCalledWith(3);
        });

        it("shows the details in their order", () => {
            const withTwo = option3();
            withTwo.phoneticsOptionDetails = [
                { ...withTwo.phoneticsOptionDetails[0], phodId: 32, phodActOrd: 1 },
                withTwo.phoneticsOptionDetails[0],
            ];
            renderEditor("/phoneticsOptionEdit/3", { forEdit: withTwo });

            expect(details()).toHaveLength(2);
        });

        it("fills the form when the phonetics option arrives", () => {
            const store = renderEditor("/phoneticsOptionEdit/3");
            expect(screen.queryByLabelText("დასახელება")).not.toBeInTheDocument();

            act(() => {
                store.dispatch(setPhoneticsOptionForEdit(option3()));
            });

            expect(nameInput()).toHaveValue("ბოლო ხმოვნის კვეცა");
        });

        it("ignores a phonetics option of another id left in the store", () => {
            const store = renderEditor("/phoneticsOptionEdit/3", { forEdit: option4() });

            expect(nameInput()).toHaveValue("");
            expect(details()).toEqual([]);

            act(() => {
                store.dispatch(setPhoneticsOptionForEdit(option3()));
            });

            expect(nameInput()).toHaveValue("ბოლო ხმოვნის კვეცა");
        });

        it("loads and shows the other phonetics option when the address moves to it", async () => {
            const store = renderEditor("/phoneticsOptionEdit/3", { forEdit: option3() });

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /phoneticsOptionEdit/4" }));
            expect(mocks.getOnePhoneticsOptionById).toHaveBeenLastCalledWith(4);
            act(() => {
                store.dispatch(setPhoneticsOptionForEdit(option4()));
            });

            expect(nameInput()).toHaveValue("ი-ს დართვა");
            expect(details()).toHaveLength(1);
        });

        it("starts an empty form without deleting when the address moves to a new phonetics option", async () => {
            renderEditor("/phoneticsOptionEdit/3", { forEdit: option3() });

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /phoneticsOptionEdit" }));

            expect(screen.getByRole("heading", { name: "იქმნება ახალი ფონეტიკური ვარიანტი" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ ფონეტიკური ვარიანტის წაშლა" })).not.toBeInTheDocument();
            expect(nameInput()).toHaveValue("");
            expect(details()).toEqual([]);
        });

        it("saves the phonetics option as it was loaded", async () => {
            renderEditor("/phoneticsOptionEdit/3", { forEdit: option3() });

            await userEvent.setup().click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updatePhoneticsOption).toHaveBeenCalledWith({
                phoneticsOptionEditFormData: option3(),
                navigate: expect.any(Function),
            });
            expect(mocks.createPhoneticsOption).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(tableNamesForClear, null);
        });

        it("saves the changed name", async () => {
            const user = userEvent.setup();
            renderEditor("/phoneticsOptionEdit/3", { forEdit: option3() });

            await user.clear(nameInput());
            await user.type(nameInput(), "ხმოვნის კვეცა");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updatePhoneticsOption).toHaveBeenCalledWith({
                phoneticsOptionEditFormData: {
                    ...option3(),
                    phoneticsOption: { phoId: 3, phoName: "ხმოვნის კვეცა" },
                },
                navigate: expect.any(Function),
            });
        });

        it("deletes the phonetics option of the address after the question", async () => {
            const user = userEvent.setup();
            renderEditor("/phoneticsOptionEdit/3", { forEdit: option3() });

            await user.click(screen.getByRole("button", { name: "ამ ფონეტიკური ვარიანტის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(
                within(dialog).getByText('დარწმუნებული ხართ, რომ გსურთ წაშალოთ ფონეტიკური ვარიანტი "ბოლო ხმოვნის კვეცა"')
            ).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deletePhoneticsOption).toHaveBeenCalledWith({ phoId: 3, navigate: expect.any(Function) });
            expect(mocks.clearTables).toHaveBeenCalledWith(tableNamesForClear, null);
        });
    });
});
