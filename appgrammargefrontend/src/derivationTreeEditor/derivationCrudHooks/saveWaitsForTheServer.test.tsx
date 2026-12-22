import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import derivationCrudReducer from "../../redux/slices/derivationCrudSlice";
import inflectionCrudReducer from "../../redux/slices/inflectionCrudSlice";
import inflectionVerbCompositionCrudReducer from "../../redux/slices/inflectionVerbCompositionCrudSlice";
import rootsReducer, { setRootById } from "../../redux/slices/rootsSlice";
import { sjul } from "../../testUtils/rootsFixtures";
import { useCreateOrUpdateDerivationBranch } from "./useCreateOrUpdateDerivationBranch";
import { useCreateOrUpdateInflection } from "./useCreateOrUpdateInflection";
import { useCreateOrUpdateInflectionVerbComposition } from "./useCreateOrUpdateInflectionVerbComposition";

// the roots must be read and the tree opened only after the server has stored the record;
// otherwise the tree shows the values from before the save
const mocks = vi.hoisted(() => ({ navigate: vi.fn(), save: vi.fn(), getRoots: vi.fn() }));

vi.mock("react-router-dom", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-router-dom")>()),
    useNavigate: () => mocks.navigate,
}));
vi.mock("../../redux/api/derivationCrudApi", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useCreateDerivationBranchMutation: () => [mocks.save, { isLoading: false }],
    useUpdateDerivationBranchMutation: () => [mocks.save, { isLoading: false }],
}));
vi.mock("../../redux/api/inflectionCrudApi", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useCreateInflectionMutation: () => [mocks.save, { isLoading: false }],
    useUpdateInflectionMutation: () => [mocks.save, { isLoading: false }],
}));
vi.mock("../../redux/api/inflectionVerbCompositionCrudApi", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useCreateInflectionVerbCompositionMutation: () => [mocks.save, { isLoading: false }],
    useUpdateInflectionVerbCompositionMutation: () => [mocks.save, { isLoading: false }],
}));
vi.mock("../../redux/api/rootsApi", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useLazyGetRootByDerivBranchIdQuery: () => [mocks.getRoots],
    useLazyGetRootByInflectionIdQuery: () => [mocks.getRoots],
    useLazyGetRootByInflectionVerbCompositionIdQuery: () => [mocks.getRoots],
}));

function useSaves() {
    const [saveDerivation] = useCreateOrUpdateDerivationBranch();
    const [saveInflection] = useCreateOrUpdateInflection();
    const [saveComposition] = useCreateOrUpdateInflectionVerbComposition();
    return {
        derivation: (dbrId: number) => saveDerivation(dbrId, 11872, { derivationBranch: { dbrId } } as never),
        inflection: (dbrId: number) => saveInflection(dbrId, 11872, { inflection: { infId: 95355 } } as never),
        composition: (dbrId: number) =>
            saveComposition(95355, dbrId, 11872, { inflectionVerbComposition: { ivcId: 9 } } as never),
    };
}

describe.each(["derivation", "inflection", "composition"] as const)("saving a %s", (kind) => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getRoots.mockReturnValue({ unwrap: () => Promise.resolve([]) });
    });

    it.each([
        ["an existing", 84],
        ["a new", 0],
    ])("waits for the server before it leaves the editor of %s record", async (_, dbrId) => {
        let finishSave = () => {};
        mocks.save.mockReturnValue(new Promise<object>((resolve) => (finishSave = () => resolve({ data: null }))));
        const store = configureStore({
            reducer: {
                derivationCrudState: derivationCrudReducer,
                inflectionCrudState: inflectionCrudReducer,
                inflectionVerbCompositionCrudState: inflectionVerbCompositionCrudReducer,
                rootsState: rootsReducer,
            },
        });
        store.dispatch(setRootById({ rootId: 11872, data: sjul }));
        const { result } = renderHook(() => useSaves(), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <Provider store={store}>
                    <MemoryRouter>{children}</MemoryRouter>
                </Provider>
            ),
        });

        // the save itself is still running here, so act must not wait for it
        await act(async () => {
            result.current[kind](dbrId);
        });
        expect(mocks.save).toHaveBeenCalledTimes(1);
        expect(mocks.getRoots).not.toHaveBeenCalled();
        expect(mocks.navigate).not.toHaveBeenCalled();

        await act(async () => finishSave());
        expect(mocks.navigate).toHaveBeenCalledTimes(1);
        expect(mocks.getRoots).toHaveBeenCalledTimes(dbrId ? 1 : 0);
    });
});
