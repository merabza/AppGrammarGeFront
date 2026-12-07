import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sjul, tvit } from "../../testUtils/rootsFixtures";
import { createTestStore, type TestStoreOptions } from "../../testUtils/testStore";
import { useCheckLoadRootsByBranchId } from "./useCheckLoadRootsByBranchId";

const mocks = vi.hoisted(() => ({ getRoots: vi.fn() }));

vi.mock("../../redux/api/rootsApi", () => ({
    useLazyGetRootByDerivBranchIdQuery: () => [mocks.getRoots],
}));

function renderCheckLoad(options: TestStoreOptions = {}) {
    const store = createTestStore(options);
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    const { result } = renderHook(() => useCheckLoadRootsByBranchId(), { wrapper });
    const checkLoad = (dbrId: number | undefined) =>
        act(() => {
            result.current[0](dbrId);
        });
    return { store, checkLoad };
}

describe("useCheckLoadRootsByBranchId", () => {
    beforeEach(() => {
        mocks.getRoots.mockReset();
    });

    it("keeps the roots it loads for a derivation that is not in the repository", async () => {
        mocks.getRoots.mockResolvedValue({ data: [sjul, tvit] });
        const { store, checkLoad } = renderCheckLoad();

        checkLoad(62842);

        await waitFor(() => expect(store.getState().rootsState.rootsRepo).toEqual({ 11872: sjul, 2620: tvit }));
        expect(mocks.getRoots).toHaveBeenCalledTimes(1);
        expect(mocks.getRoots).toHaveBeenCalledWith(62842);
        expect(store.getState().rootsState.rootLoading).toBe(false);
    });

    it("shows the roots as loading until they arrive", async () => {
        let answer!: (result: unknown) => void;
        mocks.getRoots.mockReturnValue(new Promise((resolve) => (answer = resolve)));
        const { store, checkLoad } = renderCheckLoad();

        checkLoad(80);
        expect(store.getState().rootsState.rootLoading).toBe(true);

        answer({ data: [sjul] });
        await waitFor(() => expect(store.getState().rootsState.rootLoading).toBe(false));
        expect(store.getState().rootsState.rootsRepo).toEqual({ 11872: sjul });
    });

    it("loads the roots when the root of a predecessor is missing", async () => {
        mocks.getRoots.mockResolvedValue({ data: [sjul, tvit] });
        const { store, checkLoad } = renderCheckLoad({ rootsRepo: { 11872: sjul } });

        checkLoad(62842);

        await waitFor(() => expect(store.getState().rootsState.rootsRepo).toEqual({ 11872: sjul, 2620: tvit }));
        expect(mocks.getRoots).toHaveBeenCalledWith(62842);
    });

    it("loads nothing when the derivation and the roots of its predecessors are there", () => {
        const { store, checkLoad } = renderCheckLoad({ rootsRepo: { 11872: sjul, 2620: tvit } });

        checkLoad(62842);

        expect(mocks.getRoots).not.toHaveBeenCalled();
        expect(store.getState().rootsState.rootLoading).toBe(false);
    });

    it("loads nothing without a derivation", () => {
        const { checkLoad } = renderCheckLoad();

        checkLoad(undefined);
        checkLoad(0);

        expect(mocks.getRoots).not.toHaveBeenCalled();
    });

    it("keeps no roots and stops loading when they cannot be loaded", async () => {
        mocks.getRoots.mockResolvedValue({ error: { status: 500, data: null } });
        const { store, checkLoad } = renderCheckLoad();

        checkLoad(80);

        await waitFor(() => expect(store.getState().rootsState.rootLoading).toBe(false));
        expect(store.getState().rootsState.rootsRepo).toEqual({});
    });
});
