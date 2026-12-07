import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";
import { kar, kitkh, wer } from "../../testUtils/rootsFixtures";
import { createTestStore } from "../../testUtils/testStore";
import { useClearRootsByInflectionVerbComposition } from "./useClearRootsByInflectionVerbComposition";

function clearRoots(ivcId: number) {
    const store = createTestStore({ rootsRepo: { 3000: wer, 4000: kitkh, 500: kar } });
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    const { result } = renderHook(() => useClearRootsByInflectionVerbComposition(), { wrapper });
    act(() => result.current[0](ivcId));
    return store.getState().rootsState.rootsRepo;
}

describe("useClearRootsByInflectionVerbComposition", () => {
    it("removes the roots of all the verbs the composition is made of", () => {
        expect(clearRoots(9000)).toEqual({ 500: kar });
    });

    it("removes nothing for a composition that is not in the repository", () => {
        expect(clearRoots(999)).toEqual({ 3000: wer, 4000: kitkh, 500: kar });
    });
});
