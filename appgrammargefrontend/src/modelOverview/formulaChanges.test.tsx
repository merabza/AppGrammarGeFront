//formulaChanges.test.tsx

import { configureStore, type Middleware } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FC } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dataTypesApi } from "../appcarcass/redux/api/dataTypesApi";
import { masterdataApi } from "../appcarcass/redux/api/masterdataApi";
import alertReducer from "../appcarcass/redux/slices/alertSlice";
import appParametersReducer from "../appcarcass/redux/slices/appParametersSlice";
import dataTypesReducer, { setDataTypes } from "../appcarcass/redux/slices/dataTypesSlice";
import masterDataReducer from "../appcarcass/redux/slices/masterdataSlice";
import navMenuReducer, { setNavMenu } from "../appcarcass/redux/slices/navMenuSlice";
import userReducer, { setUser } from "../appcarcass/redux/slices/userSlice";
import type { IAppUser } from "../appcarcass/redux/types/authenticationTypes";
import type { IMainMenuModel } from "../appcarcass/redux/types/userRightsTypes";
import { modelDataApi } from "../redux/api/modelDataApi";
import { nounParadigmFormulasCrudApi } from "../redux/api/nounParadigmFormulasCrudApi";
import { verbParadigmFormulasCrudApi } from "../redux/api/verbParadigmFormulasCrudApi";
import { verbPersonMarkerFormulasCrudApi } from "../redux/api/verbPersonMarkerFormulasCrudApi";
import modelDataReducer from "../redux/slices/modelDataSlice";
import nounParadigmFormulasCrudReducer from "../redux/slices/nounParadigmFormulasCrudSlice";
import verbParadigmFormulasCrudReducer from "../redux/slices/verbParadigmFormulasCrudSlice";
import verbPersonMarkerFormulasCrudReducer from "../redux/slices/verbPersonMarkerFormulasCrudSlice";
import { dataType, inflectionTables } from "../testUtils/formulaTestStore";
import { mockFetch, type FetchReply } from "../testUtils/testStore";
import NounParadigmFormulaEdit from "./NounParadigmFormulaEdit";
import NounParadigmFormulas from "./NounParadigmFormulas";
import NounParadigmsOverview from "./NounParadigmsOverview";
import VerbPersonMarkerFormulaEdit from "./VerbPersonMarkerFormulaEdit";
import VerbPersonMarkerFormulas from "./VerbPersonMarkerFormulas";
import VerbPersonMarkersOverview from "./VerbPersonMarkersOverview";
import VerbRowParadigmFormulaEdit from "./VerbRowParadigmFormulaEdit";
import VerbRowParadigmFormulas from "./VerbRowParadigmFormulas";
import VerbRowParadigmsOverview from "./VerbRowParadigmsOverview";

// The pages, the slices and the apis are the real ones here, only the server is simulated:
// what the pages show after a change depends on all of them together.

// every test opens several real pages, the first one is close to the default 5 seconds when all the files run together
vi.setConfig({ testTimeout: 20_000 });

vi.mock("../AppParameters", () => ({
    appParameters: { appName: "test", baseUrl: "http://localhost:5022/api/v1" },
}));

interface Kind {
    title: string;
    // as the menu names it; the overview loads its tables only at exactly this address
    overviewPath: string;
    listPath: string;
    editPath: string;
    Overview: FC;
    List: FC;
    Edit: FC;
    namesTable: string;
    // without the identifier of the paradigm
    listUrl: string;
    crudUrl: string;
    // the texts by which the list shows the formulas 7 and 8
    texts: [string, string];
    row: (id: number) => object;
    formData: (id: number) => object;
    // the paradigm of the formula in the form data
    paradigmField: string;
    // what must be chosen for a new formula: the label of a combo box and the value
    choices: [string, string][];
}

const nounRow = (nprId: number) => ({
    nprId,
    nounParadigmId: 3,
    nprOrderInParadigm: nprId,
    grammarCaseId: 1,
    nounNumberId: 1,
    nprSample: `ნიმუში${nprId}`,
});
const verbRow = (vprId: number) => ({
    vprId,
    verbParadigmId: 3,
    vprOrderInParadigm: vprId,
    verbTypeId: 1,
    verbRowId: 1,
    verbPersonMarkerParadigmId: 3,
    vprSample: `ნიმუში${vprId}`,
});
const markerRow = (vpmprId: number) => ({
    vpmprId,
    verbPersonMarkerParadigmId: 3,
    verbPluralityTypeId: 1,
    verbPersonId: 1,
    verbNumberId: 1,
    formulaName: `ფორმულა${vpmprId}`,
});

const kinds: Kind[] = [
    {
        title: "noun paradigm",
        overviewPath: "NounParadigmsOverview",
        listPath: "nounParadigmFormulas",
        editPath: "nounParadigmFormulaEdit",
        Overview: NounParadigmsOverview,
        List: NounParadigmFormulas,
        Edit: NounParadigmFormulaEdit,
        namesTable: "NounParadigmNamesQuery",
        listUrl: "/modeldata/getnounparadigmformulas/",
        crudUrl: "/modeleditor/nounparadigmformula/",
        texts: ["ნიმუში7", "ნიმუში8"],
        row: (id) => ({ ...nounRow(id), morphemeIds: [1011] }),
        formData: (id) => ({ nounParadigmFormula: nounRow(id), morphemeIds: [1011] }),
        paradigmField: "nounParadigmId",
        choices: [
            ["პარადიგმა", "3"],
            ["ბრუნვა", "1"],
            ["რიცხვი", "1"],
            ["2. ბრუნვის ნიშანი", "1011"],
        ],
    },
    {
        title: "verb row paradigm",
        overviewPath: "VerbRowParadigmsOverview",
        listPath: "verbRowParadigmFormulas",
        editPath: "verbRowParadigmFormulaEdit",
        Overview: VerbRowParadigmsOverview,
        List: VerbRowParadigmFormulas,
        Edit: VerbRowParadigmFormulaEdit,
        namesTable: "VerbParadigmNamesQuery",
        listUrl: "/modeldata/getverbparadigmformulas/",
        crudUrl: "/modeleditor/verbparadigmformula/",
        texts: ["ნიმუში7", "ნიმუში8"],
        row: (id) => ({ ...verbRow(id), morphemeIds: [2011] }),
        formData: (id) => ({ verbParadigmFormula: verbRow(id), morphemeIds: [2011] }),
        paradigmField: "verbParadigmId",
        choices: [
            ["პარადიგმა", "3"],
            ["ზმნის ტიპი", "1"],
            ["მწკრივი", "1"],
            ["პირის ნიშნების პარადიგმა", "3"],
            ["4. მწკრივის ნიშანი", "2011"],
        ],
    },
    {
        title: "verb person marker paradigm",
        overviewPath: "VerbPersonMarkersOverview",
        listPath: "verbPersonMarkerFormulas",
        editPath: "verbPersonMarkerFormulaEdit",
        Overview: VerbPersonMarkersOverview,
        List: VerbPersonMarkerFormulas,
        Edit: VerbPersonMarkerFormulaEdit,
        namesTable: "VerbPersonMarkerParadigmNamesQuery",
        listUrl: "/modeldata/getverbpersonmarkerformulas/",
        crudUrl: "/modeleditor/verbpersonmarkerformula/",
        // the list of the person markers shows the formula itself: ვ-…, გ-…
        texts: ["ვ", "გ"],
        row: (id) => ({ ...markerRow(id), morphemeIds: [id === 7 ? 2101 : 2102] }),
        formData: (id) => ({ verbPersonMarkerFormula: markerRow(id), morphemeIds: [id === 7 ? 2101 : 2102] }),
        paradigmField: "verbPersonMarkerParadigmId",
        choices: [
            ["მრავლობითობა", "1"],
            ["პარადიგმა", "3"],
            ["პირი", "1"],
            ["რიცხვი", "1"],
            ["1. პრეფიქსი", "2101"],
        ],
    },
];

const staticTables: { [tableName: string]: unknown[] } = {
    ...inflectionTables,
    GrammarCases: [{ grcId: 1, grcName: "სახელობითი", sortId: 1 }],
    NounNumbers: [{ nnnId: 1, nnnName: "მხოლობითი", sortId: 1 }],
    NounParadigms: [
        { npnId: 3, npnName: "ჩემთვის", sortId: 1 },
        { npnId: 4, npnName: "სხვა", sortId: 2 },
    ],
    VerbTransitions: [],
    VerbTypes: [{ vtpId: 1, vtpName: "გარდამავალი", vtpVerbPersonsCount: 2, sortId: 1 }],
    VerbSeries: [],
    VerbRows: [{ vrwId: 1, vrwName: "აწმყო", sortId: 1 }],
    VerbParadigms: [
        { vpnId: 3, vpnKey: "I", vpnName: "ჩემთვის", sortId: 1 },
        { vpnId: 4, vpnKey: "II", vpnName: "სხვა", sortId: 2 },
    ],
    VerbPersonMarkerParadigms: [
        { vpmpnId: 3, vpmpnKey: "A", sortId: 1 },
        { vpmpnId: 4, vpmpnKey: "B", sortId: 2 },
    ],
    VerbPluralityTypes: [{ vptId: 1, vptName: "მხოლობითი", sortId: 1 }],
    VerbPersons: [{ vprId: 1, vprName: "პირველი", sortId: 1 }],
    ActantGroups: [],
    VerbNumbers: [{ vnmId: 1, vnmName: "მხოლობითი", sortId: 1 }],
};

// --- the simulated server ------------------------------------------------------------------------------------------

let holdChange: Promise<void> | undefined;
let holdLoad: Promise<void> | undefined;
let deleteStatus: number;

function startServer(kind: Kind) {
    // the paradigm of every formula
    const formulas = new Map([
        [7, 3],
        [8, 3],
    ]);
    const idsOf = (paradigmId: number) => [...formulas.keys()].filter((id) => formulas.get(id) === paradigmId);
    const paradigmOf = (body: unknown) =>
        Object.values(body as { [key: string]: { [field: string]: number } }).find((f) => kind.paradigmField in f)![
            kind.paradigmField
        ];
    const formDataOf = (id: number) =>
        Object.fromEntries(
            Object.entries(kind.formData(id)).map(([key, value]) => [
                key,
                kind.paradigmField in value ? { ...value, [kind.paradigmField]: formulas.get(id) } : value,
            ])
        );
    return mockFetch(async ({ method, url, body }): Promise<FetchReply> => {
        const { pathname, searchParams } = new URL(url);
        const path = pathname.replace("/api/v1", "").toLowerCase();
        if (path === "/masterdata/gettables") {
            const names = [3, 4].map((prdId) => ({
                prdId,
                prdName: `პარადიგმა ${prdId}`,
                sortId: prdId,
                formulasCount: idsOf(prdId).length,
                inflectionsCount: 0,
            }));
            const tables: { [tableName: string]: unknown[] } = { ...staticTables, [kind.namesTable]: names };
            const entities = Object.fromEntries(searchParams.getAll("tables").map((t) => [t, tables[t] ?? []]));
            return { status: 200, body: { entities } };
        }
        if (path.startsWith(kind.listUrl))
            return { status: 200, body: idsOf(Number(path.slice(kind.listUrl.length))).map(kind.row) };
        if (method === "POST" && `${path}/` === kind.crudUrl) {
            await holdChange;
            formulas.set(9, paradigmOf(body));
            return { status: 200, body: formDataOf(9) };
        }
        if (path.startsWith(kind.crudUrl)) {
            const id = Number(path.slice(kind.crudUrl.length));
            if (method === "GET") {
                await holdLoad;
                return { status: 200, body: formDataOf(id) };
            }
            if (method === "PUT") {
                await holdChange;
                formulas.set(id, paradigmOf(body));
                return { status: 200 };
            }
            if (method === "DELETE") {
                await holdChange;
                if (deleteStatus === 200) formulas.delete(id);
                return { status: deleteStatus };
            }
        }
        return { status: 404 };
    });
}

// --- rendering -----------------------------------------------------------------------------------------------------

const Address = () => <p data-testid="address">{useLocation().pathname}</p>;
const address = () => screen.getByTestId("address").textContent;

const apis = [
    dataTypesApi,
    masterdataApi,
    modelDataApi,
    nounParadigmFormulasCrudApi,
    verbParadigmFormulasCrudApi,
    verbPersonMarkerFormulasCrudApi,
] as const;

function createStore() {
    const store = configureStore({
        reducer: {
            ...(Object.fromEntries(apis.map((api) => [api.reducerPath, api.reducer])) as object),
            alertState: alertReducer,
            appParametersState: appParametersReducer,
            dataTypesState: dataTypesReducer,
            masterDataState: masterDataReducer,
            navMenuState: navMenuReducer,
            userState: userReducer,
            modelDataState: modelDataReducer,
            nounParadigmFormulasCrudState: nounParadigmFormulasCrudReducer,
            verbParadigmFormulasCrudState: verbParadigmFormulasCrudReducer,
            verbPersonMarkerFormulasCrudState: verbPersonMarkerFormulasCrudReducer,
        },
        middleware: (getDefaultMiddleware) =>
            getDefaultMiddleware({ serializableCheck: false }).concat(apis.map((api) => api.middleware as Middleware)),
    });
    store.dispatch(setUser({ token: "test-token", appClaims: [] } as unknown as IAppUser));
    store.dispatch(
        setNavMenu({
            menuGroups: [{ menu: kinds.map((k) => ({ menLinkKey: k.overviewPath })) }],
        } as unknown as IMainMenuModel)
    );
    store.dispatch(setDataTypes(Object.keys(staticTables).map((tableName) => dataType(tableName))));
    return store;
}

function renderPages({ overviewPath, listPath, editPath, Overview, List, Edit }: Kind, path: string) {
    render(
        <Provider store={createStore()}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path={`${overviewPath}/:tabKey/:recName`} element={<Overview />} />
                    <Route path={overviewPath} element={<Overview />} />
                    <Route path={`${listPath}/:paradigmId/:formulaId`} element={<List />} />
                    <Route path={`${listPath}/:paradigmId`} element={<List />} />
                    <Route path={`${editPath}/:formulaId`} element={<Edit />} />
                    <Route path={editPath} element={<Edit />} />
                </Routes>
                <Address />
            </MemoryRouter>
        </Provider>
    );
}

const linkTo = (href: string) =>
    waitFor(() => {
        const link = screen.getAllByRole("link").find((f) => f.getAttribute("href") === href);
        if (!link) throw new Error(`no link to ${href}`);
        return link;
    });

const formulaCell = (text: string) => screen.queryByRole("cell", { name: text });

async function openEditorFromList(kind: Kind, user: ReturnType<typeof userEvent.setup>) {
    await user.click(await linkTo(`/${kind.listPath}/3`));
    await user.click(await linkTo(`/${kind.editPath}/7`));
}

async function confirmDelete(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole("button", { name: /წაშლა/ }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "დიახ" }));
}

beforeEach(() => {
    holdChange = undefined;
    holdLoad = undefined;
    deleteStatus = 200;
    Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe.each(kinds)("deleting a formula of a $title", (kind) => {
    const [deleted, kept] = kind.texts;

    it("returns to the formulas of the paradigm, without the deleted one", async () => {
        const user = userEvent.setup();
        startServer(kind);
        renderPages(kind, `/${kind.overviewPath}`);
        await openEditorFromList(kind, user);

        await confirmDelete(user);

        await waitFor(() => expect(address()).toBe(`/${kind.listPath}/3`));
        await waitFor(() => expect(formulaCell(kept)).toBeInTheDocument());
        expect(formulaCell(deleted)).not.toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 4 })).toHaveTextContent("(1)");
    });

    it("updates the number of the formulas in the list of the paradigms", async () => {
        const user = userEvent.setup();
        startServer(kind);
        renderPages(kind, `/${kind.overviewPath}`);
        expect(await linkTo(`/${kind.listPath}/3`)).toHaveTextContent("(2) (0)");
        await openEditorFromList(kind, user);
        await confirmDelete(user);
        await waitFor(() => expect(formulaCell(kept)).toBeInTheDocument());

        await user.click(screen.getByRole("link", { name: /უკან/ }));

        expect(await linkTo(`/${kind.listPath}/3`)).toHaveTextContent("(1) (0)");
    });

    it("removes the formula from a list that was opened before the server finished", async () => {
        const user = userEvent.setup();
        let finish = () => {};
        holdChange = new Promise((resolve) => (finish = resolve));
        startServer(kind);
        renderPages(kind, `/${kind.overviewPath}`);
        await openEditorFromList(kind, user);
        await confirmDelete(user);
        await user.click(screen.getByRole("button", { name: "უარი" }));
        await waitFor(() => expect(formulaCell(deleted)).toBeInTheDocument());

        finish();

        await waitFor(() => expect(formulaCell(deleted)).not.toBeInTheDocument());
        expect(formulaCell(kept)).toBeInTheDocument();
        await waitFor(() => expect(address()).toBe(`/${kind.listPath}/3`));
    });

    it("stays in the editor and keeps the formula when the server refuses", async () => {
        const user = userEvent.setup();
        deleteStatus = 400;
        startServer(kind);
        renderPages(kind, `/${kind.overviewPath}`);
        await openEditorFromList(kind, user);

        await confirmDelete(user);

        expect(await screen.findByText(/წაშლა ვერ მოხერხდა/)).toBeInTheDocument();
        expect(address()).toBe(`/${kind.editPath}/7`);
    });
});

describe.each(kinds)("saving a formula of a $title", (kind) => {
    it("updates the number of the formulas in the list of the paradigms after creating one", async () => {
        const user = userEvent.setup();
        startServer(kind);
        renderPages(kind, `/${kind.overviewPath}`);
        await user.click(await linkTo(`/${kind.listPath}/3`));
        await user.click(await linkTo(`/${kind.editPath}`));
        for (const [label, value] of kind.choices) await user.selectOptions(await screen.findByLabelText(label), value);

        await user.click(screen.getByRole("button", { name: "შექმნა" }));

        await waitFor(() => expect(address()).toBe(`/${kind.listPath}/3/9`));
        await user.click(await screen.findByRole("link", { name: /უკან/ }));
        expect(await linkTo(`/${kind.listPath}/3`)).toHaveTextContent("(3) (0)");
    });

    it("updates the numbers of both paradigms after moving one to another paradigm", async () => {
        const user = userEvent.setup();
        startServer(kind);
        renderPages(kind, `/${kind.overviewPath}`);
        await openEditorFromList(kind, user);
        await user.selectOptions(await screen.findByLabelText("პარადიგმა"), "4");

        await user.click(screen.getByRole("button", { name: "შენახვა" }));

        await waitFor(() => expect(address()).toBe(`/${kind.listPath}/4/7`));
        await user.click(await screen.findByRole("link", { name: /უკან/ }));
        expect(await linkTo(`/${kind.listPath}/3`)).toHaveTextContent("(1) (0)");
        expect(await linkTo(`/${kind.listPath}/4`)).toHaveTextContent("(1) (0)");
    });

    // the user goes to the list while the server is still saving
    async function saveAndOpenList(user: ReturnType<typeof userEvent.setup>, button: string) {
        let finish = () => {};
        holdChange = new Promise((resolve) => (finish = resolve));
        await user.click(screen.getByRole("button", { name: button }));
        await user.click(screen.getByRole("button", { name: "უარი" }));
        return () => finish();
    }
    const heading = () => screen.queryByRole("heading", { level: 4 });

    it.each([
        { paradigmId: "3", before: 2 },
        { paradigmId: "4", before: 0 },
    ])(
        "adds the new formula to a list of $before that was opened before the server finished",
        async ({ paradigmId, before }) => {
            const user = userEvent.setup();
            startServer(kind);
            renderPages(kind, `/${kind.overviewPath}`);
            await user.click(await linkTo(`/${kind.listPath}/${paradigmId}`));
            await user.click(await linkTo(`/${kind.editPath}`));
            for (const [label, value] of kind.choices)
                await user.selectOptions(await screen.findByLabelText(label), value);
            await user.selectOptions(screen.getByLabelText("პარადიგმა"), paradigmId);
            const finish = await saveAndOpenList(user, "შექმნა");
            await waitFor(() => expect(heading()).toHaveTextContent(`(${before})`));

            finish();

            await waitFor(() => expect(address()).toBe(`/${kind.listPath}/${paradigmId}/9`));
            await waitFor(() => expect(heading()).toHaveTextContent(`(${before + 1})`));
        }
    );

    it("moves the formula between the lists that were opened before the server finished", async () => {
        const user = userEvent.setup();
        startServer(kind);
        renderPages(kind, `/${kind.overviewPath}`);
        await openEditorFromList(kind, user);
        await user.selectOptions(await screen.findByLabelText("პარადიგმა"), "4");
        const finish = await saveAndOpenList(user, "შენახვა");
        // the editor returns to the list of the chosen paradigm
        await waitFor(() => expect(heading()).toHaveTextContent("(0)"));
        await user.click(await screen.findByRole("link", { name: /უკან/ }));
        await user.click(await linkTo(`/${kind.listPath}/3`));
        await waitFor(() => expect(heading()).toHaveTextContent("(2)"));

        finish();

        await waitFor(() => expect(address()).toBe(`/${kind.listPath}/4/7`));
        await waitFor(() => expect(heading()).toHaveTextContent("(1)"));
        await user.click(await screen.findByRole("link", { name: /უკან/ }));
        await user.click(await linkTo(`/${kind.listPath}/3`));
        await waitFor(() => expect(heading()).toHaveTextContent("(1)"));
        expect(formulaCell(kind.texts[0])).not.toBeInTheDocument();
    });
});

describe.each(kinds)("opening a just saved formula of a $title again", (kind) => {
    async function moveAndReturnToList(user: ReturnType<typeof userEvent.setup>) {
        await openEditorFromList(kind, user);
        await user.selectOptions(await screen.findByLabelText("პარადიგმა"), "4");
        await user.click(screen.getByRole("button", { name: "შენახვა" }));
        await waitFor(() => expect(address()).toBe(`/${kind.listPath}/4/7`));
    }

    it("shows the saved values", async () => {
        const user = userEvent.setup();
        startServer(kind);
        renderPages(kind, `/${kind.overviewPath}`);
        await moveAndReturnToList(user);

        await user.click(await linkTo(`/${kind.editPath}/7`));

        await waitFor(() => expect(screen.getByLabelText("პარადიგმა")).toHaveValue("4"));
    });

    it("does not offer the old values for editing while the saved ones are loading", async () => {
        const user = userEvent.setup();
        startServer(kind);
        renderPages(kind, `/${kind.overviewPath}`);
        await moveAndReturnToList(user);
        let finish = () => {};
        holdLoad = new Promise((resolve) => (finish = resolve));

        await user.click(await linkTo(`/${kind.editPath}/7`));

        expect(address()).toBe(`/${kind.editPath}/7`);
        expect(screen.queryByLabelText("პარადიგმა")).not.toBeInTheDocument();
        finish();
        expect(await screen.findByLabelText("პარადიგმა")).toHaveValue("4");
    });
});
