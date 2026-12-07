import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";
import { kar, sjul, tvit } from "../../testUtils/rootsFixtures";
import { createTestStore } from "../../testUtils/testStore";
import { useClearRootsByInflection } from "./useClearRootsByInflection";

function clearRoots(infId: number) {
    const store = createTestStore({ rootsRepo: { 11872: sjul, 2620: tvit, 500: kar } });
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    const { result } = renderHook(() => useClearRootsByInflection(), { wrapper });
    act(() => result.current[0](infId));
    return store.getState().rootsState.rootsRepo;
}

describe("useClearRootsByInflection", () => {
    it("removes every root the inflection's derivation comes from", () => {
        expect(clearRoots(53622)).toEqual({ 500: kar });
    });

    it("keeps the roots the inflection does not belong to", () => {
        expect(clearRoots(95355)).toEqual({ 2620: tvit, 500: kar });
    });

    it("removes nothing for an inflection that is not in the repository", () => {
        expect(clearRoots(999)).toEqual({ 11872: sjul, 2620: tvit, 500: kar });
    });
});
