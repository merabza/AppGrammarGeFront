//derivationFormulaChanges.test.tsx

import { configureStore, type Middleware } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dataTypesApi } from "../appcarcass/redux/api/dataTypesApi";
import { masterdataApi } from "../appcarcass/redux/api/masterdataApi";
import alertReducer from "../appcarcass/redux/slices/alertSlice";
import appParametersReducer from "../appcarcass/redux/slices/appParametersSlice";
import dataTypesReducer, { setDataTypes } from "../appcarcass/redux/slices/dataTypesSlice";
import masterDataReducer, { setMultipleLookupTableData } from "../appcarcass/redux/slices/masterdataSlice";
import navMenuReducer, { setNavMenu } from "../appcarcass/redux/slices/navMenuSlice";
import userReducer, { setUser } from "../appcarcass/redux/slices/userSlice";
import type { IAppUser } from "../appcarcass/redux/types/authenticationTypes";
import type { IMainMenuModel } from "../appcarcass/redux/types/userRightsTypes";
import { derivationFormulasCrudApi } from "../redux/api/derivationFormulasCrudApi";
import { modelDataApi } from "../redux/api/modelDataApi";
import derivationFormulasCrudReducer from "../redux/slices/derivationFormulasCrudSlice";
import modelDataReducer from "../redux/slices/modelDataSlice";
import { dataType } from "../testUtils/formulaTestStore";
import { mockFetch, type FetchReply } from "../testUtils/testStore";
import DerivationFormulaEdit from "./DerivationFormulaEdit";
import DerivationFormulasOverview from "./DerivationFormulasOverview";

// The pages, the slices and the apis are the real ones here, only the server is simulated:
// what the list shows after a change depends on all of them together.

// every test opens several real pages, the first one is close to the default 5 seconds when all the files run together
vi.setConfig({ testTimeout: 20_000 });

vi.mock("../AppParameters", () => ({
    appParameters: { appName: "test", baseUrl: "http://localhost:5022/api/v1" },
}));

const listPath = "/derivationFormulasOverview";
const lookupTable = "DerivationFormulasQuery";

const tables: { [tableName: string]: unknown[] } = {
    DerivationTypes: [{ drtId: 3, drtName: "ტიპი", drtAutomatic: false, morphemeGroupId: 1, sortId: 1 }],
    MorphemeGroups: [{ mogId: 1, mogName: "ჯგუფი", sortId: 1 }],
    MorphemeRanges: [
        {
            mrId: 11,
            morphemeGroupId: 1,
            mrPosition: 0,
            morphemeRangeNameId: 5,
            minNom: 0,
            maxNom: 9,
            mrBaseNom: null,
            mrSelectable: false,
        },
    ],
    MorphemeRangeNames: [{ mrnId: 5, mrnName: "რანგი" }],
    MorphemesQuery: [
        { mrpId: 110, morphemeRangeId: 11, mrpNom: 0, mrpMorpheme: "", mrpName: "0" },
        { mrpId: 111, morphemeRangeId: 11, mrpNom: 1, mrpMorpheme: "სა", mrpName: "სა" },
    ],
    PhoneticsTypes: [],
    MorphemeRangesByDerivationTypes: [{ derivationTypeId: 3, morphemeRangeId: 11 }],
};

// --- the simulated server ------------------------------------------------------------------------------------------

let holdChange: Promise<void> | undefined;
let changeStatus: number;

type FormBody = { derivationFormula: { formulaName: string } };

function startServer() {
    const names = new Map([
        [7, "პირველი"],
        [8, "მეორე"],
    ]);
    const formData = (dfId: number) => ({
        derivationFormula: {
            dfId,
            derivationTypeId: 3,
            dfAutoNounInflection: false,
            dfAutoPhoneticsType: null,
            formulaName: names.get(dfId),
        },
        morphemeIds: [111],
    });
    return mockFetch(async ({ method, url, body }): Promise<FetchReply> => {
        const { pathname, searchParams } = new URL(url);
        const path = pathname.replace("/api/v1", "").toLowerCase();
        if (path === "/masterdata/gettables") {
            const entities = Object.fromEntries(searchParams.getAll("tables").map((t) => [t, tables[t] ?? []]));
            return { status: 200, body: { entities } };
        }
        if (path === "/modeldata/getallderivationformulas")
            return {
                status: 200,
                body: [...names].map(([dfId, formulaName]) => ({
                    dfId,
                    formulaName,
                    derivationTypeId: 3,
                    derivationFormulaDetails: [111],
                })),
            };
        if (!path.startsWith("/modeleditor/derivationformula")) return { status: 404 };
        const id = Number(path.split("/")[3] ?? 9);
        if (method === "GET") return { status: 200, body: formData(id) };
        await holdChange;
        if (changeStatus !== 200) return { status: changeStatus };
        if (method === "DELETE") names.delete(id);
        else names.set(id, (body as FormBody).derivationFormula.formulaName);
        return method === "POST" ? { status: 200, body: formData(id) } : { status: 200 };
    });
}

// --- rendering -----------------------------------------------------------------------------------------------------

const Address = () => <p data-testid="address">{useLocation().pathname}</p>;
const address = () => screen.getByTestId("address").textContent;

const apis = [dataTypesApi, masterdataApi, modelDataApi, derivationFormulasCrudApi] as const;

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
            derivationFormulasCrudState: derivationFormulasCrudReducer,
        },
        middleware: (getDefaultMiddleware) =>
            getDefaultMiddleware({ serializableCheck: false }).concat(apis.map((api) => api.middleware as Middleware)),
    });
    store.dispatch(setUser({ token: "test-token", appClaims: [] } as unknown as IAppUser));
    store.dispatch(
        setNavMenu({ menuGroups: [{ menu: [{ menLinkKey: listPath.slice(1) }] }] } as unknown as IMainMenuModel)
    );
    store.dispatch(setDataTypes([...Object.keys(tables), "DerivationFormulas"].map((name) => dataType(name))));
    return store;
}

function renderList() {
    const store = createStore();
    // the routes are the same as in App.tsx
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[listPath]}>
                <Routes>
                    <Route path={`${listPath}/:tabKey/:recName`} element={<DerivationFormulasOverview />} />
                    <Route path={listPath} element={<DerivationFormulasOverview />} />
                    <Route path="/derivationFormulaEdit/:dfId" element={<DerivationFormulaEdit />} />
                    <Route path="/derivationFormulaEdit" element={<DerivationFormulaEdit />} />
                </Routes>
                <Address />
            </MemoryRouter>
        </Provider>
    );
    return store;
}

const formula = (name: string) => screen.queryByRole("link", { name });

// what the user does in the editor; every change ends with a request to the server
type User = ReturnType<typeof userEvent.setup>;
const changes = [
    {
        title: "deleting",
        run: async (user: User) => {
            await user.click(await screen.findByRole("link", { name: "პირველი" }));
            await user.click(await screen.findByRole("button", { name: /წაშლა/ }));
            await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "დიახ" }));
        },
        address: listPath,
        shown: ["მეორე"],
        hidden: ["პირველი"],
    },
    {
        title: "renaming",
        run: async (user: User) => {
            await user.click(await screen.findByRole("link", { name: "პირველი" }));
            const name = await screen.findByLabelText("ფორმულის სახელი");
            await user.clear(name);
            await user.type(name, "ახალი");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));
        },
        address: `${listPath}/df/7`,
        shown: ["მეორე", "ახალი"],
        hidden: ["პირველი"],
    },
    {
        title: "creating",
        run: async (user: User) => {
            await user.click(await screen.findByRole("link", { name: "დერივაციის ახალი ფორმულის შექმნა" }));
            await user.selectOptions(await screen.findByLabelText("დერივაციის ტიპი"), "3");
            await user.selectOptions(await screen.findByLabelText("1. რანგი"), "111");
            await user.type(screen.getByLabelText("ფორმულის სახელი"), "ახალი");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));
        },
        address: `${listPath}/df/9`,
        shown: ["პირველი", "მეორე", "ახალი"],
        hidden: [],
    },
];

beforeEach(() => {
    holdChange = undefined;
    changeStatus = 200;
    Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe.each(changes)("$title a derivation formula", (change) => {
    async function expectChangedList() {
        await waitFor(() => {
            expect(address()).toBe(change.address);
            change.shown.forEach((name) => expect(formula(name)).toBeInTheDocument());
            change.hidden.forEach((name) => expect(formula(name)).not.toBeInTheDocument());
        });
    }

    it("returns to the changed list", async () => {
        const user = userEvent.setup();
        startServer();
        renderList();

        await change.run(user);

        await expectChangedList();
    });

    it("changes a list that was opened before the server finished", async () => {
        const user = userEvent.setup();
        let finish = () => {};
        holdChange = new Promise((resolve) => (finish = resolve));
        startServer();
        renderList();
        await change.run(user);
        await user.click(screen.getByRole("button", { name: "უარი" }));
        await waitFor(() => expect(formula("პირველი")).toBeInTheDocument());

        finish();

        await expectChangedList();
    });

    it("drops the names of the formulas that were loaded before the server finished", async () => {
        const user = userEvent.setup();
        let finish = () => {};
        holdChange = new Promise((resolve) => (finish = resolve));
        startServer();
        const store = renderList();
        await change.run(user);
        store.dispatch(
            setMultipleLookupTableData({
                realyNeedLookupTables: [lookupTable],
                tablesData: { [lookupTable]: [{ id: 7, name: "პირველი" }] },
            } as never)
        );
        expect(store.getState().masterDataState.mdLookupRepo).toHaveProperty(lookupTable);

        finish();

        await waitFor(() => expect(address()).toBe(change.address));
        expect(store.getState().masterDataState.mdLookupRepo).not.toHaveProperty(lookupTable);
    });

    it("stays in the editor and changes nothing when the server refuses", async () => {
        const user = userEvent.setup();
        changeStatus = 400;
        startServer();
        const store = renderList();
        await change.run(user);

        await waitFor(() =>
            expect(store.getState().alertState.alert.ApiMutation).toHaveLength(1)
        );
        expect(address()).toMatch(/^\/derivationFormulaEdit/);
    });
});
