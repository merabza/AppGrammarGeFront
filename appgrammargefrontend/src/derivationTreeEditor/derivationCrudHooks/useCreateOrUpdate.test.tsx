//useCreateOrUpdate.test.tsx

import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import derivationCrudReducer, { setduplicateDerivationBranchId } from "../../redux/slices/derivationCrudSlice";
import inflectionCrudReducer, { setduplicateInflectionId } from "../../redux/slices/inflectionCrudSlice";
import inflectionVerbCompositionCrudReducer, {
    setduplicateInflectionVerbCompositionId,
} from "../../redux/slices/inflectionVerbCompositionCrudSlice";
import rootsReducer, { setRootById } from "../../redux/slices/rootsSlice";
import { sjul, wer } from "../../testUtils/rootsFixtures";
import { useCreateOrUpdateDerivationBranch } from "./useCreateOrUpdateDerivationBranch";
import { useCreateOrUpdateInflection } from "./useCreateOrUpdateInflection";
import { useCreateOrUpdateInflectionVerbComposition } from "./useCreateOrUpdateInflectionVerbComposition";

// what each save sends and where it goes afterwards; saveWaitsForTheServer.test.tsx checks the order of these steps
const mocks = vi.hoisted(() => ({
    navigate: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    getRoots: vi.fn(),
    creating: false,
    updating: false,
}));

vi.mock("react-router-dom", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-router-dom")>()),
    useNavigate: () => mocks.navigate,
}));
vi.mock("../../redux/api/derivationCrudApi", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useCreateDerivationBranchMutation: () => [mocks.create, { isLoading: mocks.creating }],
    useUpdateDerivationBranchMutation: () => [mocks.update, { isLoading: mocks.updating }],
}));
vi.mock("../../redux/api/inflectionCrudApi", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useCreateInflectionMutation: () => [mocks.create, { isLoading: mocks.creating }],
    useUpdateInflectionMutation: () => [mocks.update, { isLoading: mocks.updating }],
}));
vi.mock("../../redux/api/inflectionVerbCompositionCrudApi", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useCreateInflectionVerbCompositionMutation: () => [mocks.create, { isLoading: mocks.creating }],
    useUpdateInflectionVerbCompositionMutation: () => [mocks.update, { isLoading: mocks.updating }],
}));
vi.mock("../../redux/api/rootsApi", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useLazyGetRootByDerivBranchIdQuery: () => [mocks.getRoots],
    useLazyGetRootByInflectionIdQuery: () => [mocks.getRoots],
    useLazyGetRootByInflectionVerbCompositionIdQuery: () => [mocks.getRoots],
}));

function useKind(kind: "derivation" | "inflection" | "composition") {
    const [saveDerivation, savingDerivation] = useCreateOrUpdateDerivationBranch();
    const [saveInflection, savingInflection] = useCreateOrUpdateInflection();
    const [saveComposition, savingComposition] = useCreateOrUpdateInflectionVerbComposition();
    const derivation = { derivationBranch: { dbrId: 80 } } as never;
    const inflection = { inflection: { infId: 95355 } } as never;
    const composition = { inflectionVerbComposition: { ivcId: 9000 } } as never;
    return {
        derivation: {
            save: (isNew: boolean) => saveDerivation(isNew ? 0 : 80, 11872, derivation),
            saving: savingDerivation,
            data: derivation,
        },
        inflection: {
            save: (isNew: boolean) => saveInflection(isNew ? 0 : 84, 11872, inflection),
            saving: savingInflection,
            data: inflection,
        },
        composition: {
            save: (isNew: boolean) => saveComposition(3100, isNew ? 0 : 3001, 3000, composition),
            saving: savingComposition,
            data: composition,
        },
    }[kind];
}

function renderKind(kind: "derivation" | "inflection" | "composition") {
    const store = configureStore({
        reducer: {
            derivationCrudState: derivationCrudReducer,
            inflectionCrudState: inflectionCrudReducer,
            inflectionVerbCompositionCrudState: inflectionVerbCompositionCrudReducer,
            rootsState: rootsReducer,
        },
    });
    const { result } = renderHook(() => useKind(kind), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <Provider store={store}>
                <MemoryRouter>{children}</MemoryRouter>
            </Provider>
        ),
    });
    // the roots arrive after the first render, as in the application
    act(() => {
        store.dispatch(setRootById({ rootId: 11872, data: sjul }));
        store.dispatch(setRootById({ rootId: 3000, data: wer }));
    });
    return { store, result };
}

const duplicates = {
    derivation: {
        set: setduplicateDerivationBranchId,
        get: (s: ReturnType<typeof renderKind>["store"]) => s.getState().derivationCrudState.duplicateDerivationBranchId,
    },
    inflection: {
        set: setduplicateInflectionId,
        get: (s: ReturnType<typeof renderKind>["store"]) => s.getState().inflectionCrudState.duplicateInflectionId,
    },
    composition: {
        set: setduplicateInflectionVerbCompositionId,
        get: (s: ReturnType<typeof renderKind>["store"]) =>
            s.getState().inflectionVerbCompositionCrudState.duplicateInflectionVerbCompositionId,
    },
};

describe.each([
    ["derivation", 80, "/root/11872/80"],
    ["inflection", 95355, "/root/11872/84/95355"],
    ["composition", 9000, "/root/3000/3001/3100/9000"],
] as const)("saving a %s", (kind, recordId, recordPath) => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.creating = false;
        mocks.updating = false;
        mocks.create.mockResolvedValue({ data: null });
        mocks.update.mockResolvedValue({ data: null });
        mocks.getRoots.mockReturnValue({ unwrap: () => Promise.resolve([]) });
    });

    it("updates an existing record, reads its roots again and opens it in the tree", async () => {
        const { result } = renderKind(kind);

        await act(async () => result.current.save(false));

        expect(mocks.update).toHaveBeenCalledExactlyOnceWith(result.current.data);
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.getRoots).toHaveBeenCalledExactlyOnceWith(recordId);
        expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(recordPath);
    });

    it("creates a new record", async () => {
        const { result } = renderKind(kind);

        await act(async () => result.current.save(true));

        expect(mocks.create).toHaveBeenCalledExactlyOnceWith(result.current.data);
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it("forgets the duplicate of the previous save", async () => {
        const { store, result } = renderKind(kind);
        act(() => {
            store.dispatch(duplicates[kind].set(777));
        });

        await act(async () => result.current.save(false));

        expect(duplicates[kind].get(store)).toBeNull();
    });

    it.each([
        [false, false],
        [true, false],
        [false, true],
    ])("is busy while the server creates (%s) or updates (%s)", (creating, updating) => {
        mocks.creating = creating;
        mocks.updating = updating;

        expect(renderKind(kind).result.current.saving).toBe(creating || updating);
    });
});
