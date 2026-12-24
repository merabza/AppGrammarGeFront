//paradigmFormulasCrudApi.test.ts

import { configureStore, type Middleware } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import alertReducer from "../../appcarcass/redux/slices/alertSlice";
import appParametersReducer from "../../appcarcass/redux/slices/appParametersSlice";
import masterDataReducer, { setMultipleTableData } from "../../appcarcass/redux/slices/masterdataSlice";
import userReducer, { setUser } from "../../appcarcass/redux/slices/userSlice";
import type { IAppUser } from "../../appcarcass/redux/types/authenticationTypes";
import { mockFetch, type FetchReply } from "../../testUtils/testStore";
import modelDataReducer, {
    setNounParadigmFormulas,
    setVerbParadigmFormulas,
    setVerbPersonMarkerFormulas,
} from "../slices/modelDataSlice";
import nounReducer from "../slices/nounParadigmFormulasCrudSlice";
import verbReducer from "../slices/verbParadigmFormulasCrudSlice";
import markerReducer from "../slices/verbPersonMarkerFormulasCrudSlice";
import { nounParadigmFormulasCrudApi as nounApi } from "./nounParadigmFormulasCrudApi";
import { verbParadigmFormulasCrudApi as verbApi } from "./verbParadigmFormulasCrudApi";
import { verbPersonMarkerFormulasCrudApi as markerApi } from "./verbPersonMarkerFormulasCrudApi";

// The three crud apis of the paradigm formulas behave alike, so they share the tests.

const baseUrl = "http://localhost:5022/api/v1";
vi.mock("../../AppParameters", () => ({
    appParameters: { appName: "test", baseUrl: "http://localhost:5022/api/v1" },
}));

function createStore() {
    const store = configureStore({
        reducer: {
            [nounApi.reducerPath]: nounApi.reducer,
            [verbApi.reducerPath]: verbApi.reducer,
            [markerApi.reducerPath]: markerApi.reducer,
            alertState: alertReducer,
            appParametersState: appParametersReducer,
            masterDataState: masterDataReducer,
            userState: userReducer,
            modelDataState: modelDataReducer,
            nounState: nounReducer,
            verbState: verbReducer,
            markerState: markerReducer,
        },
        middleware: (getDefaultMiddleware) =>
            getDefaultMiddleware({ serializableCheck: false }).concat([
                nounApi.middleware as Middleware,
                verbApi.middleware as Middleware,
                markerApi.middleware as Middleware,
            ]),
    });
    store.dispatch(setUser({ token: "test-token", appClaims: [] } as unknown as IAppUser));
    return store;
}
type TestStore = ReturnType<typeof createStore>;
type State = ReturnType<TestStore["getState"]>;

// the thunks of the three apis have different types
const run = (store: TestStore, thunk: unknown) => (store.dispatch as (action: unknown) => Promise<unknown>)(thunk);

const nounForm = (nprId: number) => ({
    nounParadigmFormula: {
        nprId,
        nounParadigmId: 3,
        nprOrderInParadigm: 0,
        grammarCaseId: 1,
        nounNumberId: 1,
        nprSample: "კაცის",
    },
    morphemeIds: [1011],
});
const verbForm = (vprId: number) => ({
    verbParadigmFormula: {
        vprId,
        verbParadigmId: 3,
        verbTypeId: 1,
        verbRowId: 1,
        verbPersonMarkerParadigmId: 5,
        vprSample: "წერს",
    },
    morphemeIds: [2011],
});
const markerForm = (vpmprId: number) => ({
    verbPersonMarkerFormula: {
        vpmprId,
        verbPluralityTypeId: 1,
        verbPersonMarkerParadigmId: 3,
        verbPersonId: 1,
        verbNumberId: 1,
        formulaName: "ვ",
    },
    morphemeIds: [2101],
});

const kinds = [
    {
        title: "noun paradigm",
        url: `${baseUrl}/modeleditor/nounParadigmformula`,
        listPath: "/nounParadigmFormulas",
        namesTable: "NounParadigmNamesQuery",
        form: nounForm as (id: number) => object,
        getOne: () => nounApi.endpoints.getOneNounParadigmFormulaById.initiate(7),
        create: (navigate: () => void) =>
            nounApi.endpoints.createNounParadigmFormula.initiate({ nounParadigmFormulaFormData: nounForm(0), navigate }),
        update: (navigate: () => void) =>
            nounApi.endpoints.updateNounParadigmFormula.initiate({ nounParadigmFormulaFormData: nounForm(7), navigate }),
        remove: (navigate: () => void) =>
            nounApi.endpoints.deleteNounParadigmFormula.initiate({ nprId: 7, paradigmId: 3, navigate }),
        setFormulas: () =>
            setNounParadigmFormulas({ paradigmId: 3, data: [{ nprId: 7 }, { nprId: 8 }] as never }),
        forEdit: (s: State) => s.nounState.nounParadigmFormulaForEdit,
        cached: (s: State) => s.modelDataState.nounParadigmFormulas[3],
        kept: [{ nprId: 8 }],
    },
    {
        title: "verb row paradigm",
        url: `${baseUrl}/modeleditor/verbParadigmformula`,
        listPath: "/verbRowParadigmFormulas",
        namesTable: "VerbParadigmNamesQuery",
        form: verbForm as (id: number) => object,
        getOne: () => verbApi.endpoints.getOneVerbParadigmFormulaById.initiate(7),
        create: (navigate: () => void) =>
            verbApi.endpoints.createVerbParadigmFormula.initiate({ verbParadigmFormulaFormData: verbForm(0), navigate }),
        update: (navigate: () => void) =>
            verbApi.endpoints.updateVerbParadigmFormula.initiate({ verbParadigmFormulaFormData: verbForm(7), navigate }),
        remove: (navigate: () => void) =>
            verbApi.endpoints.deleteVerbParadigmFormula.initiate({ vprId: 7, paradigmId: 3, navigate }),
        setFormulas: () =>
            setVerbParadigmFormulas({ paradigmId: 3, data: [{ vprId: 7 }, { vprId: 8 }] as never }),
        forEdit: (s: State) => s.verbState.verbParadigmFormulaForEdit,
        cached: (s: State) => s.modelDataState.verbParadigmFormulas[3],
        kept: [{ vprId: 8 }],
    },
    {
        title: "verb person marker paradigm",
        url: `${baseUrl}/modeleditor/verbpersonmarkerformula`,
        listPath: "/verbPersonMarkerFormulas",
        namesTable: "VerbPersonMarkerParadigmNamesQuery",
        form: markerForm as (id: number) => object,
        getOne: () => markerApi.endpoints.getOneVerbPersonMarkerFormulaById.initiate(7),
        create: (navigate: () => void) =>
            markerApi.endpoints.createVerbPersonMarkerFormula.initiate({
                verbPersonMarkerFormulaFormData: markerForm(0),
                navigate,
            }),
        update: (navigate: () => void) =>
            markerApi.endpoints.updateVerbPersonMarkerFormula.initiate({
                verbPersonMarkerFormulaFormData: markerForm(7),
                navigate,
            }),
        remove: (navigate: () => void) =>
            markerApi.endpoints.deleteVerbPersonMarkerFormula.initiate({ vpmprId: 7, paradigmId: 3, navigate }),
        setFormulas: () =>
            setVerbPersonMarkerFormulas({ paradigmId: 3, data: [{ vpmprId: 7 }, { vpmprId: 8 }] as never }),
        forEdit: (s: State) => s.markerState.verbPersonMarkerFormulaForEdit,
        cached: (s: State) => s.modelDataState.verbPersonMarkerFormulas[3],
        kept: [{ vpmprId: 8 }],
    },
];

const refusal: FetchReply = { status: 400, body: [{ errorCode: "Refused", errorMessage: "უარი" }] };
const refused = [{ errorCode: "Refused", errorMessage: "უარი" }];

afterEach(() => {
    vi.unstubAllGlobals();
});

describe.each(kinds)("crud api of the $title formulas", (kind) => {
    // the store holds the formulas 7 and 8 of paradigm 3 and the counts of the formulas
    function arrange(reply: FetchReply) {
        const calls = mockFetch(() => reply);
        const store = createStore();
        store.dispatch(kind.setFormulas());
        store.dispatch(
            setMultipleTableData({
                realyNeedTables: [kind.namesTable],
                tablesData: { [kind.namesTable]: [{ prdId: 3 }] },
            } as unknown as Parameters<typeof setMultipleTableData>[0])
        );
        return { calls, store, navigate: vi.fn() };
    }
    const countsCached = (state: State) => kind.namesTable in state.masterDataState.mdataRepo;

    it("loads one formula for editing", async () => {
        const { calls, store } = arrange({ status: 200, body: kind.form(7) });

        await run(store, kind.getOne());

        expect(calls).toMatchObject([{ method: "GET", url: `${kind.url}/7` }]);
        expect(kind.forEdit(store.getState())).toEqual(kind.form(7));
    });

    it("reports a failed load", async () => {
        const { store } = arrange(refusal);

        await run(store, kind.getOne());

        expect(store.getState().alertState.alert).toEqual({ ApiLoad: refused });
    });

    it("creates a formula, drops the lists and the counts and goes to it in the list", async () => {
        const { calls, store, navigate } = arrange({ status: 200, body: kind.form(9) });

        await run(store, kind.create(navigate));

        expect(calls).toMatchObject([{ method: "POST", url: kind.url, body: kind.form(0) }]);
        expect(kind.forEdit(store.getState())).toEqual(kind.form(9));
        expect(kind.cached(store.getState())).toBeUndefined();
        expect(countsCached(store.getState())).toBe(false);
        expect(navigate.mock.calls).toEqual([[`${kind.listPath}/3/9`]]);
    });

    it("updates a formula, drops the lists and the counts and goes to it in the list", async () => {
        const { calls, store, navigate } = arrange({ status: 200 });

        await run(store, kind.update(navigate));

        expect(calls).toMatchObject([{ method: "PUT", url: `${kind.url}/7`, body: kind.form(7) }]);
        expect(kind.cached(store.getState())).toBeUndefined();
        expect(countsCached(store.getState())).toBe(false);
        expect(navigate.mock.calls).toEqual([[`${kind.listPath}/3/7`]]);
    });

    it("deletes a formula, drops it and the counts and goes to the list", async () => {
        const { calls, store, navigate } = arrange({ status: 200 });

        await run(store, kind.remove(navigate));

        expect(calls).toMatchObject([{ method: "DELETE", url: `${kind.url}/7` }]);
        expect(kind.cached(store.getState())).toEqual(kind.kept);
        expect(countsCached(store.getState())).toBe(false);
        expect(navigate.mock.calls).toEqual([[`${kind.listPath}/3`]]);
    });

    it.each(["create", "update", "remove"] as const)("only reports the error when the server refuses to %s", async (action) => {
        const { store, navigate } = arrange(refusal);

        await run(store, kind[action](navigate));

        expect(store.getState().alertState.alert).toEqual({ ApiMutation: refused });
        expect(kind.cached(store.getState())).toHaveLength(2);
        expect(countsCached(store.getState())).toBe(true);
        expect(navigate).not.toHaveBeenCalled();
    });
});
