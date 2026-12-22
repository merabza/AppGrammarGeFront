//changesOpenTheTree.test.tsx

import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import rootsReducer, { clearRoot, setRootById } from "../../redux/slices/rootsSlice";
import type { RootFullModel } from "../../redux/types/rootsTypes";
import { kar, sjul, tvit, wer } from "../../testUtils/rootsFixtures";
import { useConfirmRejectDerivationBranch } from "./useConfirmRejectDerivationBranch";
import { useConfirmRejectInflection } from "./useConfirmRejectInflection";
import { useConfirmRejectInflectionVerbComposition } from "./useConfirmRejectInflectionVerbComposition";
import { useCreateOrUpdateDerivationBranch } from "./useCreateOrUpdateDerivationBranch";
import { useCreateOrUpdateInflection } from "./useCreateOrUpdateInflection";
import { useCreateOrUpdateInflectionVerbComposition } from "./useCreateOrUpdateInflectionVerbComposition";
import { useDeleteDerivationBranch } from "./useDeleteDerivationBranch";
import { useDeleteInflection } from "./useDeleteInflection";
import { useDeleteInflectionVerbComposition } from "./useDeleteInflectionVerbComposition";

// Saving, deleting and confirming a record: what is sent, and where the tree opens when the server has accepted it.
const mocks = vi.hoisted(() => ({
    navigate: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    confirm: vi.fn(),
    getRoots: vi.fn(),
    onDone: vi.fn(),
    busy: { create: false, update: false },
}));

vi.mock("react-router-dom", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-router-dom")>()),
    useNavigate: () => mocks.navigate,
}));
vi.mock("../../redux/api/derivationCrudApi", () => ({
    useCreateDerivationBranchMutation: () => [mocks.create, { isLoading: mocks.busy.create }],
    useUpdateDerivationBranchMutation: () => [mocks.update, { isLoading: mocks.busy.update }],
    useDeleteDerivationBranchMutation: () => [mocks.remove, {}],
    useConfirmRejectDerivationBranchChangeMutation: () => [mocks.confirm, {}],
}));
vi.mock("../../redux/api/inflectionCrudApi", () => ({
    useCreateInflectionMutation: () => [mocks.create, { isLoading: mocks.busy.create }],
    useUpdateInflectionMutation: () => [mocks.update, { isLoading: mocks.busy.update }],
    useDeleteInflectionMutation: () => [mocks.remove, {}],
    useConfirmRejectInflectionChangeMutation: () => [mocks.confirm, {}],
}));
vi.mock("../../redux/api/inflectionVerbCompositionCrudApi", () => ({
    useCreateInflectionVerbCompositionMutation: () => [mocks.create, { isLoading: mocks.busy.create }],
    useUpdateInflectionVerbCompositionMutation: () => [mocks.update, { isLoading: mocks.busy.update }],
    useDeleteInflectionVerbCompositionMutation: () => [mocks.remove, {}],
    useConfirmRejectInflectionVerbCompositionChangeMutation: () => [mocks.confirm, {}],
}));
vi.mock("../../redux/api/rootsApi", () => ({
    useLazyGetRootByDerivBranchIdQuery: () => [mocks.getRoots],
    useLazyGetRootByInflectionIdQuery: () => [mocks.getRoots],
    useLazyGetRootByInflectionVerbCompositionIdQuery: () => [mocks.getRoots],
}));

type Kind = "derivation" | "inflection" | "composition";

// the ids of the address; a record opened from the issues has only its own id there
interface Address {
    rootId?: number;
    dbrId?: number;
    infId?: number;
}

function useRecord(kind: Kind) {
    const [saveDerivation, savingDerivation] = useCreateOrUpdateDerivationBranch();
    const [deleteDerivation] = useDeleteDerivationBranch();
    const [confirmDerivation] = useConfirmRejectDerivationBranch();
    const [saveInflection, savingInflection] = useCreateOrUpdateInflection();
    const [deleteInflection] = useDeleteInflection();
    const [confirmInflection] = useConfirmRejectInflection();
    const [saveComposition, savingComposition] = useCreateOrUpdateInflectionVerbComposition();
    const [deleteComposition] = useDeleteInflectionVerbComposition();
    const [confirmComposition] = useConfirmRejectInflectionVerbComposition();
    const done = mocks.onDone;
    return {
        derivation: {
            saving: savingDerivation,
            save: (id: number, a: Address) => saveDerivation(a.rootId, dataOf(kind, id), done),
            remove: (id: number, a: Address) => deleteDerivation(id, a.rootId, done),
            confirm: (id: number, a: Address) => confirmDerivation(id, a.rootId, true, false, done),
        },
        inflection: {
            saving: savingInflection,
            save: (id: number, a: Address) => saveInflection(a.dbrId, a.rootId, dataOf(kind, id), done),
            remove: (id: number, a: Address) => deleteInflection(id, a.dbrId, a.rootId, done),
            confirm: (id: number, a: Address) => confirmInflection(id, a.dbrId, a.rootId, true, false, done),
        },
        composition: {
            saving: savingComposition,
            save: (id: number, a: Address) => saveComposition(a.infId, a.dbrId, a.rootId, dataOf(kind, id), done),
            remove: (id: number, a: Address) => deleteComposition(id, a.infId, a.dbrId, a.rootId, done),
            confirm: (id: number, a: Address) =>
                confirmComposition(id, a.infId, a.dbrId, a.rootId, true, false, done),
        },
    }[kind];
}

function dataOf(kind: Kind, id: number) {
    return {
        derivation: { derivationBranch: { dbrId: id } },
        inflection: { inflection: { infId: id } },
        composition: { inflectionVerbComposition: { ivcId: id } },
    }[kind] as never;
}

function renderRecord(kind: Kind, ...cachedRoots: RootFullModel[]) {
    const store = configureStore({ reducer: { rootsState: rootsReducer } });
    const { result } = renderHook(() => useRecord(kind), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <Provider store={store}>
                <MemoryRouter>{children}</MemoryRouter>
            </Provider>
        ),
    });
    // the roots arrive after the first render, as in the application
    act(() => cachedRoots.forEach((data) => store.dispatch(setRootById({ rootId: data.root.rootId, data }))));
    return { store, result };
}

const serverHas = (...roots: RootFullModel[]) => mocks.getRoots.mockResolvedValue({ data: roots });

beforeEach(() => {
    vi.clearAllMocks();
    mocks.busy = { create: false, update: false };
    [mocks.update, mocks.remove, mocks.confirm].forEach((mock) => mock.mockResolvedValue({ data: null }));
});

describe.each<[Kind, number, Address, RootFullModel, string, string]>([
    ["derivation", 80, { rootId: 11872 }, sjul, "/root/11872/80", "/root/11872/84"],
    ["inflection", 95355, { rootId: 11872, dbrId: 84 }, sjul, "/root/11872/84/95355", "/root/11872/84"],
    [
        "composition",
        9000,
        { rootId: 3000, dbrId: 3001, infId: 3100 },
        wer,
        "/root/3000/3001/3100/9000",
        "/root/3000/3001/3100",
    ],
])("a %s", (kind, id, address, root, recordPath, parentPath) => {
    beforeEach(() => {
        serverHas(root);
        mocks.create.mockResolvedValue({ data: dataOf(kind, id) });
    });

    describe.each<[string, Address]>([
        ["the whole address", address],
        ["only its own id in the address", {}],
    ])("with %s", (_, a) => {
        it("is updated and opened in the tree", async () => {
            const { result } = renderRecord(kind, root);

            await act(async () => result.current.save(id, a));

            expect(mocks.update).toHaveBeenCalledExactlyOnceWith(dataOf(kind, id));
            expect(mocks.create).not.toHaveBeenCalled();
            expect(mocks.getRoots).toHaveBeenCalledExactlyOnceWith(id);
            expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(recordPath);
        });

        it("is deleted by its own id and its parent is opened", async () => {
            const { result } = renderRecord(kind, root);

            await act(async () => result.current.remove(id, a));

            expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(id);
            expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(parentPath);
        });

        it("is confirmed and opened in the tree", async () => {
            const { result } = renderRecord(kind, root);

            await act(async () => result.current.confirm(id, a));

            expect(mocks.confirm).toHaveBeenCalledExactlyOnceWith(
                expect.objectContaining({ confirm: true, withAllDescendants: false })
            );
            expect(Object.values(mocks.confirm.mock.lastCall?.[0] as object)).toContain(id);
            expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(recordPath);
        });

        // rejecting a new record deletes it
        it("opens its parent when the confirmed or rejected record is gone", async () => {
            serverHas();
            const { result } = renderRecord(kind, root);

            await act(async () => result.current.confirm(id, a));

            expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(parentPath);
        });
    });

    it("is created and opened by the id the server gave it, over the cached root without it", async () => {
        const old = { ...root, branches: root.branches.slice(0, 1), nounInflections: [], inflectionVerbCompositions: [] };
        const { store, result } = renderRecord(kind, old);

        await act(async () => result.current.save(0, {}));

        expect(mocks.create).toHaveBeenCalledExactlyOnceWith(dataOf(kind, 0));
        expect(mocks.update).not.toHaveBeenCalled();
        expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(recordPath);
        expect(store.getState().rootsState.rootsRepo[root.root.rootId]).toEqual(root);
    });

    it("opens the duplicate that keeps the change of a user without the confirm right", async () => {
        mocks.update.mockResolvedValue({ data: id });
        const { result } = renderRecord(kind, root);

        await act(async () => result.current.save(77, address));

        expect(mocks.getRoots).toHaveBeenCalledExactlyOnceWith(id);
        expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(recordPath);
    });

    it.each(["create", "update", "remove", "confirm"] as const)(
        "waits for the server and stays in the editor when it refuses to %s",
        async (action) => {
            let answer: (value: object) => void = () => {};
            mocks[action].mockReturnValue(new Promise((resolve) => (answer = resolve)));
            const { result } = renderRecord(kind, root);
            const run = {
                create: () => result.current.save(0, address),
                update: () => result.current.save(id, address),
                remove: () => result.current.remove(id, address),
                confirm: () => result.current.confirm(id, address),
            }[action];

            await act(async () => {
                run();
            });
            expect(mocks[action]).toHaveBeenCalledTimes(1);
            expect(mocks.onDone).not.toHaveBeenCalled();
            expect(mocks.navigate).not.toHaveBeenCalled();

            await act(async () => answer({ error: { status: 400, data: {} } }));
            expect(mocks.onDone).not.toHaveBeenCalled();
            expect(mocks.getRoots).not.toHaveBeenCalled();
            expect(mocks.navigate).not.toHaveBeenCalled();
        }
    );

    // the editor clears the cached roots in onDone, so the fresh ones have to come after it
    it("clears the old data first, then reads the roots and opens the tree", async () => {
        const { store, result } = renderRecord(kind, root);
        const steps: string[] = [];
        mocks.onDone.mockImplementationOnce(() => {
            steps.push("cleared");
            store.dispatch(clearRoot(root.root.rootId));
        });
        mocks.getRoots.mockImplementationOnce(async () => {
            steps.push("roots");
            return { data: [root] };
        });
        mocks.navigate.mockImplementationOnce(() => steps.push("tree"));

        await act(async () => result.current.save(id, address));

        expect(steps).toEqual(["cleared", "roots", "tree"]);
        expect(store.getState().rootsState.rootsRepo).toHaveProperty(`${root.root.rootId}`);
    });

    it("still leaves the editor when the change is stored but the roots cannot be read", async () => {
        mocks.getRoots.mockResolvedValue({ error: { status: 500 } });
        const { result } = renderRecord(kind, root);

        await act(async () => result.current.save(id, address));

        expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(parentPath);
    });

    it.each([
        [false, false],
        [true, false],
        [false, true],
    ])("is busy while the server creates (%s) or updates (%s)", (create, update) => {
        mocks.busy = { create, update };

        expect(renderRecord(kind, root).result.current.saving).toBe(create || update);
    });

    it("cannot be deleted or confirmed before it is saved", async () => {
        const { result } = renderRecord(kind, root);

        await act(async () => {
            result.current.remove(0, address);
            result.current.confirm(0, address);
        });

        expect(mocks.remove).not.toHaveBeenCalled();
        expect(mocks.confirm).not.toHaveBeenCalled();
    });
});

describe("a record that changed its place", () => {
    it("is opened in the root of its new base", async () => {
        const moved = {
            ...kar,
            nounInflections: [
                {
                    ...sjul.nounInflections[0],
                    inflectionPredecessors: [
                        { baseNom: 0, parentBranchId: 501, phoneticsTypeId: null, phoneticsChangeId: null },
                    ],
                },
            ],
        };
        serverHas(moved);
        // the root of the new base is cached without the inflection
        const { store, result } = renderRecord("inflection", sjul, kar);

        await act(async () => result.current.save(95355, { rootId: 11872, dbrId: 84 }));

        expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith("/root/500/501/95355");
        expect(store.getState().rootsState.rootsRepo[500].nounInflections).toHaveLength(1);
    });

    // თვითსჯულ has a base in both roots; after its deletion the open root stays open
    it.each([
        [11872, "/root/11872/84"],
        [2620, "/root/2620/63451"],
    ])("leaves the root %i open after a compound derivation is deleted", async (rootId, path) => {
        const { result } = renderRecord("derivation", sjul, tvit);

        await act(async () => result.current.remove(62842, { rootId }));

        expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(path);
    });
});
