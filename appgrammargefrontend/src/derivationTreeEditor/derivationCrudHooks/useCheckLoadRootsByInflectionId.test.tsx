import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sjul, tvit } from "../../testUtils/rootsFixtures";
import { createTestStore, type TestStoreOptions } from "../../testUtils/testStore";
import { useCheckLoadRootsByInflectionId } from "./useCheckLoadRootsByInflectionId";

const mocks = vi.hoisted(() => ({ getRoots: vi.fn() }));

vi.mock("../../redux/api/rootsApi", () => ({
    useLazyGetRootByInflectionIdQuery: () => [mocks.getRoots],
}));

function renderCheckLoad(options: TestStoreOptions = {}) {
    const store = createTestStore(options);
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    const { result } = renderHook(() => useCheckLoadRootsByInflectionId(), { wrapper });
    const checkLoad = (infId: number | undefined) =>
        act(() => {
            result.current[0](infId);
        });
    return { store, checkLoad };
}

describe("useCheckLoadRootsByInflectionId", () => {
    beforeEach(() => {
        mocks.getRoots.mockReset();
    });

    it("keeps the roots it loads for an inflection that is not in the repository", async () => {
        mocks.getRoots.mockResolvedValue({ data: [sjul, tvit] });
        const { store, checkLoad } = renderCheckLoad();

        checkLoad(53622);

        await waitFor(() => expect(store.getState().rootsState.rootsRepo).toEqual({ 11872: sjul, 2620: tvit }));
        expect(mocks.getRoots).toHaveBeenCalledTimes(1);
        expect(mocks.getRoots).toHaveBeenCalledWith(53622);
        expect(store.getState().rootsState.rootLoading).toBe(false);
    });

    it("shows the roots as loading until they arrive", async () => {
        let answer!: (result: unknown) => void;
        mocks.getRoots.mockReturnValue(new Promise((resolve) => (answer = resolve)));
        const { store, checkLoad } = renderCheckLoad();

        checkLoad(95355);
        expect(store.getState().rootsState.rootLoading).toBe(true);

        answer({ data: [sjul] });
        await waitFor(() => expect(store.getState().rootsState.rootLoading).toBe(false));
        expect(store.getState().rootsState.rootsRepo).toEqual({ 11872: sjul });
    });

    it("loads the roots when a root its derivation comes from is missing", async () => {
        mocks.getRoots.mockResolvedValue({ data: [sjul, tvit] });
        const { store, checkLoad } = renderCheckLoad({ rootsRepo: { 11872: sjul } });

        checkLoad(53622);

        await waitFor(() => expect(store.getState().rootsState.rootsRepo).toEqual({ 11872: sjul, 2620: tvit }));
        expect(mocks.getRoots).toHaveBeenCalledWith(53622);
    });

    it("loads nothing when the inflection and all the roots it needs are there", () => {
        const { store, checkLoad } = renderCheckLoad({ rootsRepo: { 11872: sjul, 2620: tvit } });

        checkLoad(53622);

        expect(mocks.getRoots).not.toHaveBeenCalled();
        expect(store.getState().rootsState.rootLoading).toBe(false);
    });

    it("loads nothing without an inflection", () => {
        const { checkLoad } = renderCheckLoad();

        checkLoad(undefined);
        checkLoad(0);

        expect(mocks.getRoots).not.toHaveBeenCalled();
    });

    it("keeps no roots and stops loading when they cannot be loaded", async () => {
        mocks.getRoots.mockResolvedValue({ error: { status: 500, data: null } });
        const { store, checkLoad } = renderCheckLoad();

        checkLoad(95355);

        await waitFor(() => expect(store.getState().rootsState.rootLoading).toBe(false));
        expect(store.getState().rootsState.rootsRepo).toEqual({});
    });
});
