//testStore.ts

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { vi } from "vitest";
import alertReducer from "../appcarcass/redux/slices/alertSlice";
import masterDataReducer from "../appcarcass/redux/slices/masterdataSlice";
import userReducer from "../appcarcass/redux/slices/userSlice";
import type { IAppUser } from "../appcarcass/redux/types/authenticationTypes";
import type { ILookup } from "../appcarcass/redux/types/masterdataTypes";
import type { DerivationBranchData } from "../derivationTreeEditor/TypesAndSchemas/DerivationBranchDataTypeAndSchema";
import type { InflectionVerbCompositionData } from "../derivationTreeEditor/TypesAndSchemas/InflectionVerbCompositionDataTypeAndSchema";
import type { DerivationFormula } from "../masterData/mdTypes";
import derivationCrudReducer from "../redux/slices/derivationCrudSlice";
import inflectionVerbCompositionCrudReducer from "../redux/slices/inflectionVerbCompositionCrudSlice";
import modelDataReducer from "../redux/slices/modelDataSlice";
import rootsReducer from "../redux/slices/rootsSlice";

// The part of the application store that the pages use in tests.
// The slices are registered here as well as in src/redux/store.ts.
const rootReducer = combineReducers({
    alertState: alertReducer,
    masterDataState: masterDataReducer,
    userState: userReducer,
    derivationCrudState: derivationCrudReducer,
    inflectionVerbCompositionCrudState: inflectionVerbCompositionCrudReducer,
    modelDataState: modelDataReducer,
    rootsState: rootsReducer,
});

export type TestRootState = ReturnType<typeof rootReducer>;

export const testBaseUrl = "http://localhost:5022/api/v1";

export interface TestStoreOptions {
    // the logged-in user; without it nobody is logged in
    user?: { userName: string; appClaims?: string[] };
    lookups?: { [tableName: string]: ILookup[] };
    // whole master-data tables (mdataRepo)
    tables?: { [tableName: string]: unknown[] };
    // master data is being loaded: all of it, or the tables marked true
    mdWorkingOnLoad?: boolean;
    mdWorkingOnLoadingTables?: { [tableName: string]: boolean };
    alerts?: TestRootState["alertState"]["alert"];
    derivationFormulas?: DerivationFormula[];
    derivationBranchForEdit?: DerivationBranchData | null;
    inflectionVerbCompositionForEdit?: InflectionVerbCompositionData | null;
    rootLoading?: boolean;
    rootsRepo?: TestRootState["rootsState"]["rootsRepo"];
}

export function createTestStore(options: TestStoreOptions = {}) {
    const initial = rootReducer(undefined, { type: "@@test/init" });
    return configureStore({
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
                mdLookupRepo: options.lookups ?? {},
                mdataRepo: (options.tables ?? {}) as TestRootState["masterDataState"]["mdataRepo"],
                mdWorkingOnLoad: options.mdWorkingOnLoad ?? false,
                mdWorkingOnLoadingTables: options.mdWorkingOnLoadingTables ?? {},
            },
            derivationCrudState: {
                ...initial.derivationCrudState,
                derivationBranchForEdit: options.derivationBranchForEdit ?? null,
            },
            inflectionVerbCompositionCrudState: {
                ...initial.inflectionVerbCompositionCrudState,
                inflectionVerbCompositionForEdit: options.inflectionVerbCompositionForEdit ?? null,
            },
            modelDataState: { ...initial.modelDataState, derivationFormulas: options.derivationFormulas ?? [] },
            rootsState: {
                ...initial.rootsState,
                rootLoading: options.rootLoading ?? false,
                rootsRepo: options.rootsRepo ?? {},
            },
        },
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
}

export type TestStore = ReturnType<typeof createTestStore>;

export interface FetchCall {
    method: string;
    url: string;
    body: unknown;
    authorization: string | null;
}

export interface FetchReply {
    status: number;
    body?: unknown;
    // a text/html answer instead of a JSON body
    text?: string;
}

// Replaces the global fetch; every request is recorded and answered by the given function
// (a promise that never settles keeps the request pending).
export function mockFetch(reply: (call: FetchCall) => FetchReply | Promise<FetchReply>): FetchCall[] {
    const calls: FetchCall[] = [];
    vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const request = input instanceof Request ? input : new Request(input, init);
            const text = await request.text();
            const call: FetchCall = {
                method: request.method,
                url: request.url,
                body: text ? JSON.parse(text) : undefined,
                authorization: request.headers.get("authorization"),
            };
            calls.push(call);
            const { status, body, text: html } = await reply(call);
            if (html !== undefined)
                return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
            return new Response(body === undefined ? null : JSON.stringify(body), {
                status,
                headers: { "Content-Type": "application/json" },
            });
        })
    );
    return calls;
}
