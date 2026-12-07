import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { kitkh, wer } from "../../testUtils/rootsFixtures";
import { createTestStore, type TestStoreOptions } from "../../testUtils/testStore";
import { useCheckLoadRootsByInflectionVerbCompositionId } from "./useCheckLoadRootsByInflectionVerbCompositionId";

const mocks = vi.hoisted(() => ({ getRoots: vi.fn() }));

vi.mock("../../redux/api/rootsApi", () => ({
    useLazyGetRootByInflectionVerbCompositionIdQuery: () => [mocks.getRoots],
}));

function renderCheckLoad(options: TestStoreOptions = {}) {
    const store = createTestStore(options);
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    const { result } = renderHook(() => useCheckLoadRootsByInflectionVerbCompositionId(), { wrapper });
    const checkLoad = (ivcId: number | undefined) =>
        act(() => {
            result.current[0](ivcId);
        });
    return { store, checkLoad };
}

describe("useCheckLoadRootsByInflectionVerbCompositionId", () => {
    beforeEach(() => {
        mocks.getRoots.mockReset();
    });

    it("keeps the roots it loads for a verb composition that is not in the repository", async () => {
        mocks.getRoots.mockResolvedValue({ data: [wer, kitkh] });
        const { store, checkLoad } = renderCheckLoad();

        checkLoad(9000);

        await waitFor(() => expect(store.getState().rootsState.rootsRepo).toEqual({ 3000: wer, 4000: kitkh }));
        expect(mocks.getRoots).toHaveBeenCalledTimes(1);
        expect(mocks.getRoots).toHaveBeenCalledWith(9000);
        expect(store.getState().rootsState.rootLoading).toBe(false);
    });

    it("shows the roots as loading until they arrive", async () => {
        let answer!: (result: unknown) => void;
        mocks.getRoots.mockReturnValue(new Promise((resolve) => (answer = resolve)));
        const { store, checkLoad } = renderCheckLoad();

        checkLoad(9000);
        expect(store.getState().rootsState.rootLoading).toBe(true);

        answer({ data: [wer, kitkh] });
        await waitFor(() => expect(store.getState().rootsState.rootLoading).toBe(false));
        expect(store.getState().rootsState.rootsRepo).toEqual({ 3000: wer, 4000: kitkh });
    });

    it("loads the roots when the root of one of its verbs is missing", async () => {
        mocks.getRoots.mockResolvedValue({ data: [wer, kitkh] });
        const { store, checkLoad } = renderCheckLoad({ rootsRepo: { 3000: wer } });

        checkLoad(9000);

        await waitFor(() => expect(store.getState().rootsState.rootsRepo).toEqual({ 3000: wer, 4000: kitkh }));
        expect(mocks.getRoots).toHaveBeenCalledWith(9000);
    });

    it("loads nothing when the composition and the roots of its verbs are there", () => {
        const { store, checkLoad } = renderCheckLoad({ rootsRepo: { 3000: wer, 4000: kitkh } });

        checkLoad(9000);

        expect(mocks.getRoots).not.toHaveBeenCalled();
        expect(store.getState().rootsState.rootLoading).toBe(false);
    });

    it("loads nothing without a verb composition", () => {
        const { checkLoad } = renderCheckLoad();

        checkLoad(undefined);
        checkLoad(0);

        expect(mocks.getRoots).not.toHaveBeenCalled();
    });

    it("keeps no roots and stops loading when they cannot be loaded", async () => {
        mocks.getRoots.mockResolvedValue({ error: { status: 500, data: null } });
        const { store, checkLoad } = renderCheckLoad();

        checkLoad(9000);

        await waitFor(() => expect(store.getState().rootsState.rootLoading).toBe(false));
        expect(store.getState().rootsState.rootsRepo).toEqual({});
    });
});
