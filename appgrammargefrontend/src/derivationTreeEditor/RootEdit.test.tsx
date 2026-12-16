//RootEdit.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type MultiCombEditor from "../appcarcass/editorParts/MultiCombEditor";
import alertReducer, { clearAllAlerts, setAlertApiLoadError, setAlertApiMutationError } from "../appcarcass/redux/slices/alertSlice";
import masterDataReducer, { setMultipleTableData } from "../appcarcass/redux/slices/masterdataSlice";
import userReducer from "../appcarcass/redux/slices/userSlice";
import type { IAppUser } from "../appcarcass/redux/types/authenticationTypes";
import type { Classifier, PhoneticsChangeQueryModel } from "../masterData/mdTypes";
import rootCrudReducer, { setDeleteFailureRoot, setRootForEdit } from "../redux/slices/rootCrudSlice";
import rootsReducer, { clearForConfirmRootsPagesMemo, clearMemo, clearRoot } from "../redux/slices/rootsSlice";
import RootEdit from "./RootEdit";
import type { RootData } from "./TypesAndSchemas/RootDataTypeAndSchema";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    clearTables: vi.fn(),
    loadRootById: vi.fn(),
    createRoot: vi.fn(),
    updateRoot: vi.fn(),
    deleteRoot: vi.fn(),
    confirmRejectRootChange: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { loadingRoot: false, deleteFailure: false },
    // the props the page gave the replaced phonetics changes' editor last
    multiComb: undefined as unknown,
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("../redux/api/rootCrudApi", () => ({
    useLazyOnlyRootByIdQuery: () => [mocks.loadRootById, { isLoading: mocks.status.loadingRoot }],
    useCreateRootMutation: () => [mocks.createRoot, { isLoading: false }],
    useUpdateRootMutation: () => [mocks.updateRoot, { isLoading: false }],
    useDeleteRootMutation: () => [mocks.deleteRoot, { isLoading: false, isError: mocks.status.deleteFailure }],
    useConfirmRejectRootChangeMutation: () => [mocks.confirmRejectRootChange, { isLoading: false, isError: false }],
}));
// The phonetics changes' editor is replaced: the tests read the props the page gives it and call its callbacks
vi.mock("../appcarcass/editorParts/MultiCombEditor", () => ({
    default: (props: unknown) => {
        mocks.multiComb = props;
        return <div>ფონეტიკური ცვლილებების რედაქტორი</div>;
    },
}));

type MultiCombProps = ComponentProps<typeof MultiCombEditor>;

const multiCombProps = () => mocks.multiComb as MultiCombProps;

const classifiers: Classifier[] = [
    { clfId: 14, clfKey: "kegli", clfName: "ქეგლი" },
    { clfId: 4, clfKey: "arch", clfName: "არქაიზმი" },
];

const phoneticsChanges: PhoneticsChangeQueryModel[] = [
    { phcId: 3, phcName: "კვეცა", onlyPhoneticsType: false },
    { phcId: 4, phcName: "მხოლოდ ტიპის", onlyPhoneticsType: true },
    { phcId: 5, phcName: "მეტათეზისი", onlyPhoneticsType: false },
];

const tables = { Classifiers: classifiers, PhoneticsChangesQuery: phoneticsChanges };
const tableNamesForLoad = ["Classifiers", "PhoneticsChangesQuery"];

const creator = { userName: "merab" };
const confirmer = { userName: "nino", appClaims: ["Edit", "Confirm"] };

// root 11872 სჯულ
function existing(changes: Partial<RootData["root"]> = {}): RootData {
    return {
        root: {
            rootId: 11872,
            rootName: "სჯულ",
            rootHomonymIndex: 1,
            rootNote: "ძველი",
            recordStatusId: 0,
            classifierId: 14,
            creator: "merab",
            applier: null,
            ...changes,
        },
        basePhoneticsCombDetails: [3],
    };
}

const rootReducer = combineReducers({
    alertState: alertReducer,
    masterDataState: masterDataReducer,
    userState: userReducer,
    rootCrudState: rootCrudReducer,
    rootsState: rootsReducer,
});

interface StoreOptions {
    user?: { userName: string; appClaims?: string[] };
    tables?: { [tableName: string]: unknown[] };
    mdWorkingOnLoad?: boolean;
    mdWorkingOnLoadingTables?: { [tableName: string]: boolean };
    rootForEdit?: RootData;
}

function createStore(options: StoreOptions) {
    const initial = rootReducer(undefined, { type: "@@test/init" });
    const store = configureStore({
        reducer: rootReducer,
        preloadedState: {
            ...initial,
            userState: {
                ...initial.userState,
                user: options.user ? ({ token: "test-token", appClaims: [], ...options.user } as IAppUser) : null,
            },
            masterDataState: {
                ...initial.masterDataState,
                mdWorkingOnLoad: options.mdWorkingOnLoad ?? false,
                mdWorkingOnLoadingTables: options.mdWorkingOnLoadingTables ?? {},
            },
            rootCrudState: { ...initial.rootCrudState, rootForEdit: options.rootForEdit ?? null },
        },
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
    if (options.tables) {
        const tablesData = options.tables;
        store.dispatch(setMultipleTableData({ realyNeedTables: Object.keys(tablesData), tablesData }));
    }
    return store;
}

function loaded(options: StoreOptions = {}): StoreOptions {
    return { user: creator, tables, ...options };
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
                    <Route path="/rootEdit/:rootId" element={<RootEdit />} />
                    <Route path="/rootEdit" element={<RootEdit />} />
                    <Route path="/root/:rootId" element={<div>ძირის ხე</div>} />
                </Routes>
                <GoTo to="/rootEdit" />
                <GoTo to="/rootEdit/2620" />
            </MemoryRouter>
        </Provider>
    );
    return { store, dispatch };
}

const nameBox = () => screen.getByLabelText("ძირი");
const classifierSelect = () => screen.getByLabelText("კლასიფიკატორი");

function lastSaved(mock: typeof mocks.createRoot) {
    return (mock.mock.lastCall?.[0] as { rootData: RootData }).rootData;
}

describe("RootEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.assign(mocks.status, { loadingRoot: false, deleteFailure: false });
        mocks.multiComb = undefined;
    });

    describe("loading", () => {
        it("asks once for the tables it needs", () => {
            renderEditor("/rootEdit", loaded());

            expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(tableNamesForLoad);
        });

        it.each<[string, StoreOptions, Partial<typeof mocks.status>]>([
            ["all master data is", { mdWorkingOnLoad: true }, {}],
            ["one of the tables is", { mdWorkingOnLoadingTables: { Classifiers: false, PhoneticsChangesQuery: true } }, {}],
            ["the root is", {}, { loadingRoot: true }],
        ])("waits while %s loading", (_, options, status) => {
            Object.assign(mocks.status, status);
            renderEditor("/rootEdit/11872", loaded({ ...options, rootForEdit: existing() }));

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
            expect(screen.queryByLabelText("ძირი")).not.toBeInTheDocument();
        });

        it("shows the load errors instead of the editor", () => {
            const { store } = renderEditor("/rootEdit", loaded());

            act(() => {
                store.dispatch(setAlertApiLoadError([{ errorCode: "TableNotFound", errorMessage: "ცხრილი ვერ ჩაიტვირთა" }]));
            });

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
            expect(screen.getByText("ცხრილი ვერ ჩაიტვირთა")).toBeInTheDocument();
            expect(screen.queryByLabelText("ძირი")).not.toBeInTheDocument();
        });

        it.each(Object.keys(tables))("reports a loading problem while %s is missing", (tableName) => {
            const without = Object.fromEntries(Object.entries(tables).filter(([name]) => name !== tableName));
            renderEditor("/rootEdit", loaded({ tables: without }));

            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it("reports a loading problem while the root of the address is not there", () => {
            renderEditor("/rootEdit/11872", loaded());

            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
            expect(mocks.loadRootById).toHaveBeenCalledWith(11872);
        });
    });

    describe("a new root", () => {
        it("shows an empty root editor", () => {
            renderEditor("/rootEdit", loaded());

            expect(screen.getByRole("heading", { name: "იქმნება ახალი ძირი" })).toBeInTheDocument();
            expect(nameBox()).toHaveValue("");
            expect(screen.getByLabelText("ომონიმიის სორტირების ნომერი")).toHaveValue(0);
            expect(screen.getByLabelText("შენიშვნა")).toHaveValue("");
            expect(classifierSelect()).toHaveValue("0");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("");
            expect(mocks.loadRootById).not.toHaveBeenCalled();
        });

        it("offers neither deleting nor confirming", () => {
            renderEditor("/rootEdit", loaded({ user: confirmer }));

            expect(screen.queryByRole("button", { name: "ამ ძირის წაშლა" })).not.toBeInTheDocument();
            expect(screen.queryByLabelText("სტატუსი")).not.toBeInTheDocument();
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeInTheDocument();
        });

        it("cannot be created without a name", () => {
            renderEditor("/rootEdit", loaded());

            expect(screen.getByText("ძირის სახელი შევსებული უნდა იყოს")).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
        });

        it("stays on the page and does not send a form that has errors", () => {
            renderEditor("/rootEdit", loaded());
            const form = nameBox().closest("form") as HTMLFormElement;
            const submit = createEvent.submit(form);

            fireEvent(form, submit);

            expect(submit.defaultPrevented).toBe(true);
            expect(mocks.createRoot).not.toHaveBeenCalled();
            expect(mocks.clearTables).not.toHaveBeenCalled();
        });

        it("shows the name with the homonym index as the result", async () => {
            const user = userEvent.setup();
            renderEditor("/rootEdit", loaded());

            await user.type(nameBox(), "წერ");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("წერ:0");

            await user.clear(screen.getByLabelText("ომონიმიის სორტირების ნომერი"));
            await user.type(screen.getByLabelText("ომონიმიის სორტირების ნომერი"), "2");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("წერ:2");
        });

        it("lists the classifiers by name after 'არცერთი'", () => {
            renderEditor("/rootEdit", loaded());

            expect(
                within(classifierSelect())
                    .getAllByRole("option")
                    .map((option) => [option.getAttribute("value"), option.textContent])
            ).toEqual([
                ["0", "არცერთი"],
                ["4", "არქაიზმი"],
                ["14", "ქეგლი"],
            ]);
        });

        it("creates the root and clears the cached data it changes", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/rootEdit", loaded());

            await user.type(nameBox(), "წერ");
            await user.selectOptions(classifierSelect(), "4");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createRoot).toHaveBeenCalledTimes(1);
            expect(mocks.createRoot).toHaveBeenCalledWith({
                rootData: {
                    root: {
                        rootId: 0,
                        classifierId: 4,
                        rootName: "წერ",
                        rootHomonymIndex: 0,
                        rootNote: "",
                        recordStatusId: 0,
                        creator: "",
                    },
                    basePhoneticsCombDetails: [],
                },
                navigate: expect.any(Function),
            });
            expect(mocks.updateRoot).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(dispatch).toHaveBeenCalledWith(clearRoot(0));
            expect(dispatch).toHaveBeenCalledWith(clearMemo());
            expect(dispatch).toHaveBeenCalledWith(clearForConfirmRootsPagesMemo());
        });

        it("offers the phonetics changes of the result without the type-only ones", () => {
            renderEditor("/rootEdit", loaded());

            const multiComb = multiCombProps();
            expect(multiComb.label).toBe("შედეგის ფონეტიკური შესაძლებლობები");
            expect(multiComb.controlGroupId).toBe("basePhoneticsCombDetails");
            expect(multiComb.IntValueList).toEqual([]);
            expect(multiComb.dataMember).toEqual([phoneticsChanges[0], phoneticsChanges[2]]);
            expect(multiComb.firstItem).toEqual({ id: 0, name: "აირჩიე ფონეტიკური ცვლილება" });
            expect(multiComb.valueMember).toBe("phcId");
            expect(multiComb.displayMember).toBe("phcName");
        });

        it("adds, sets and removes the phonetics changes of the result", async () => {
            const user = userEvent.setup();
            renderEditor("/rootEdit", loaded());
            await user.type(nameBox(), "წერ");
            const save = screen.getByRole("button", { name: "შექმნა" });
            const fieldPath = (index: number) => `${multiCombProps().controlGroupId}[${index}]`;

            act(() => multiCombProps().onPlusButtonClick());
            expect(multiCombProps().IntValueList).toEqual([0]);
            expect(screen.getByText("გამოყოფილ უჯრაში ფონეტიკური ცვლილება არჩეული უნდა იყოს")).toBeInTheDocument();
            expect(save).toBeDisabled();

            act(() => multiCombProps().onChangeComboValue(fieldPath(0), 0, 5));
            act(() => multiCombProps().onPlusButtonClick());
            act(() => multiCombProps().onChangeComboValue(fieldPath(1), 1, 3));
            expect(multiCombProps().IntValueList).toEqual([5, 3]);

            act(() => multiCombProps().onTrashButtonClick(0));
            expect(multiCombProps().IntValueList).toEqual([3]);

            await user.click(save);
            expect(lastSaved(mocks.createRoot).basePhoneticsCombDetails).toEqual([3]);
        });

        it("goes back and clears the messages on 'უარი'", async () => {
            const { store } = renderEditor("/rootEdit", loaded(), "/root/11872");
            act(() => {
                store.dispatch(setAlertApiMutationError([{ errorCode: "SaveFailed", errorMessage: "შენახვა ვერ მოხერხდა" }]));
            });
            expect(screen.getByText("შენახვა ვერ მოხერხდა")).toBeInTheDocument();

            await userEvent.setup().click(screen.getByRole("button", { name: "უარი" }));

            expect(screen.getByText("ძირის ხე")).toBeInTheDocument();
            expect(store.getState().alertState.alert).toEqual({});
        });

        it("ignores a root left from an earlier edit", () => {
            renderEditor("/rootEdit", loaded({ rootForEdit: existing() }));

            expect(nameBox()).toHaveValue("");
            expect(screen.getByRole("heading", { name: "იქმნება ახალი ძირი" })).toBeInTheDocument();
        });
    });

    describe("an existing root", () => {
        it("loads the root of the address", () => {
            renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing() }));

            expect(mocks.loadRootById).toHaveBeenCalledTimes(1);
            expect(mocks.loadRootById).toHaveBeenCalledWith(11872);
        });

        it("shows the loaded root", () => {
            renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing() }));

            expect(screen.getByRole("heading", { name: "ძირის რედაქტორი" })).toBeInTheDocument();
            expect(nameBox()).toHaveValue("სჯულ");
            expect(screen.getByLabelText("ომონიმიის სორტირების ნომერი")).toHaveValue(1);
            expect(screen.getByLabelText("შენიშვნა")).toHaveValue("ძველი");
            expect(classifierSelect()).toHaveValue("14");
            expect(screen.getByLabelText("შედეგი")).toHaveValue("სჯულ:1");
            expect(multiCombProps().IntValueList).toEqual([3]);
            expect(screen.getByRole("button", { name: "შენახვა" })).toBeEnabled();
        });

        it("shows the root once it arrives", () => {
            const { store } = renderEditor("/rootEdit/11872", loaded());

            act(() => {
                store.dispatch(setRootForEdit(existing()));
            });

            expect(nameBox()).toHaveValue("სჯულ");
        });

        it("ignores a root of another id until its own arrives", () => {
            const { store } = renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing({ rootId: 2620, rootName: "თვით" }) }));

            expect(nameBox()).toHaveValue("");

            act(() => {
                store.dispatch(setRootForEdit(existing()));
            });

            expect(nameBox()).toHaveValue("სჯულ");
        });

        it("saves the changes", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing() }));

            await user.clear(screen.getByLabelText("შენიშვნა"));
            await user.type(screen.getByLabelText("შენიშვნა"), "ახალი");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateRoot).toHaveBeenCalledWith({
                rootData: { ...existing(), root: { ...existing().root, rootNote: "ახალი" } },
                navigate: expect.any(Function),
            });
            expect(mocks.createRoot).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(dispatch).toHaveBeenCalledWith(clearRoot(11872));
            expect(dispatch).toHaveBeenCalledWith(clearAllAlerts());
        });

        it("starts an empty form when the address moves to a new root", async () => {
            renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing() }));

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /rootEdit" }));

            expect(screen.getByRole("heading", { name: "იქმნება ახალი ძირი" })).toBeInTheDocument();
            expect(nameBox()).toHaveValue("");
            expect(multiCombProps().IntValueList).toEqual([]);
        });

        it("loads the other root when the address moves to it", async () => {
            renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing() }));

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /rootEdit/2620" }));

            expect(mocks.loadRootById).toHaveBeenCalledTimes(2);
            expect(mocks.loadRootById).toHaveBeenLastCalledWith(2620);
        });
    });

    describe("rights", () => {
        it("lets the creator of a new-status root save and delete it", () => {
            renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing() }));

            expect(screen.getByRole("button", { name: "შენახვა" })).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "ამ ძირის წაშლა" })).toBeInTheDocument();
        });

        it("does not let somebody else change a new-status root", () => {
            renderEditor("/rootEdit/11872", loaded({ user: { userName: "nino" }, rootForEdit: existing() }));

            expect(screen.queryByRole("button", { name: "შენახვა" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "ამ ძირის წაშლა" })).not.toBeInTheDocument();
        });

        it("does not let a logged-out user create a root", () => {
            renderEditor("/rootEdit", loaded({ user: undefined }));

            expect(nameBox()).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "შექმნა" })).not.toBeInTheDocument();
        });
    });

    describe("deleting", () => {
        it("deletes the root after the question and clears the cached data", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing() }));

            await user.click(screen.getByRole("button", { name: "ამ ძირის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(within(dialog).getByText('დარწმუნებული ხართ, რომ გსურთ წაშალოთ ძირი "სჯულ:1"')).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deleteRoot).toHaveBeenCalledWith({ rootId: 11872, navigate: expect.any(Function) });
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
            expect(dispatch).toHaveBeenCalledWith(clearRoot(11872));
            expect(dispatch).toHaveBeenCalledWith(clearMemo());
        });

        it("reports a failed deletion and lets it be dismissed", async () => {
            mocks.status.deleteFailure = true;
            const { dispatch } = renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing() }));

            const dialog = await screen.findByRole("dialog");
            expect(within(dialog).getByText("ძირის წაშლისას მოხდა შეცდომა, წაშლა ვერ მოხერხდა")).toBeInTheDocument();
            await userEvent.setup().click(within(dialog).getByRole("button", { name: "კარგი" }));

            expect(dispatch).toHaveBeenCalledWith(setDeleteFailureRoot(false));
        });
    });

    describe("confirming", () => {
        it("shows the status of the root to a confirmer", () => {
            renderEditor("/rootEdit/11872", loaded({ user: confirmer, rootForEdit: existing() }));

            expect(screen.getByLabelText("სტატუსი")).toHaveValue("ახალი");
            expect(screen.getByLabelText("შემქმნელი")).toHaveValue("merab");
        });

        it("hides the confirmation from users without the confirm right", () => {
            renderEditor("/rootEdit/11872", loaded({ rootForEdit: existing() }));

            expect(screen.queryByLabelText("სტატუსი")).not.toBeInTheDocument();
        });

        it.each<[string, boolean, boolean]>([
            ["დადასტურება", true, false],
            ["მთლიანი უარყოფა", false, true],
        ])("sends '%s' after the question and clears the cached data", async (button, confirm, withAllDescendants) => {
            const user = userEvent.setup();
            renderEditor("/rootEdit/11872", loaded({ user: confirmer, rootForEdit: existing() }));

            await user.click(screen.getByRole("button", { name: button }));
            const dialog = await screen.findByRole("dialog");
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.confirmRejectRootChange).toHaveBeenCalledWith({
                rootId: 11872,
                confirm,
                withAllDescendants,
                navigate: expect.any(Function),
            });
            expect(mocks.clearTables).toHaveBeenCalledWith(null, tableNamesForLoad);
        });
    });
});
