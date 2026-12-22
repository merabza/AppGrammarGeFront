//RootDerivationTree.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import alertReducer, { setAlertApiLoadError } from "../appcarcass/redux/slices/alertSlice";
import masterDataReducer, {
    setMdWorkingOnLoadingListData,
    setMdWorkingOnLoadingTablesList,
    setMultipleTableData,
} from "../appcarcass/redux/slices/masterdataSlice";
import navMenuReducer, { setMenuLoading, setNavMenu } from "../appcarcass/redux/slices/navMenuSlice";
import type { IMainMenuModel } from "../appcarcass/redux/types/userRightsTypes";
import type { Classifier, DerivationType, InflectionType } from "../masterData/mdTypes";
import rootsReducer, { setRootById, setRootLoading } from "../redux/slices/rootsSlice";
import type { RootFullModel } from "../redux/types/rootsTypes";
import { kar, sjul, wer } from "../testUtils/rootsFixtures";
import type Paradigm from "./Paradigm";
import RootDerivationTree from "./RootDerivationTree";

const mocks = vi.hoisted(() => ({
    loadRootById: vi.fn(),
    checkLoadMdTables: vi.fn(),
    // the props the page gave the replaced paradigms, in the order they were rendered
    paradigms: [] as unknown[],
}));

vi.mock("./RootsHooks/useRootById", () => ({
    useRootById: () => [mocks.loadRootById, false],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
// The paradigm loads its own data; it is replaced to read what the page gives it
vi.mock("./Paradigm", () => ({
    default: (props: unknown) => {
        mocks.paradigms.push(props);
        return <div>პარადიგმა</div>;
    },
}));

type ParadigmProps = ComponentProps<typeof Paradigm>;

const classifiers: Classifier[] = [{ clfId: 14, clfKey: "kegli", clfName: "ქეგლი" }];
const derivationTypes: DerivationType[] = [
    {
        drtId: 0,
        drtKey: "root",
        drtName: "ძირი",
        morphemeGroupId: 1,
        drtAutomatic: false,
        drtFolderName: "Brown",
    },
];
const inflectionTypes = [
    { iftId: 1, iftKey: "noun", iftName: "სახელი", morphemeGroupId: 2, iftFileName: "Olive" },
    { iftId: 2, iftKey: "verb", iftName: "ზმნა", morphemeGroupId: 3, iftFileName: "Teal" },
] as InflectionType[];

const nounPartsOfSpeech = [{ npsId: 2, npsKey: "Noun", npsName: "არსებითი სახელი" }];
const tables = {
    Classifiers: classifiers,
    DerivationTypes: derivationTypes,
    InflectionTypes: inflectionTypes,
    NounPartsOfSpeech: nounPartsOfSpeech,
};

function menu(...menLinkKeys: string[]): IMainMenuModel {
    return {
        menuGroups: [
            {
                mengId: 1,
                mengKey: "main",
                mengName: "მთავარი",
                sortId: 1,
                mengIconName: null,
                hidden: false,
                expanded: true,
                menu: menLinkKeys.map((menLinkKey, index) => ({
                    menId: index + 1,
                    menKey: menLinkKey,
                    menName: menLinkKey,
                    menValue: null,
                    menGroupId: 1,
                    sortId: index + 1,
                    menLinkKey,
                    menIconName: null,
                    create: false,
                    update: false,
                    delete: false,
                    confirm: false,
                })),
            },
        ],
    };
}

const withSearch = menu("issues", "basesearch");

const rootReducer = combineReducers({
    alertState: alertReducer,
    masterDataState: masterDataReducer,
    navMenuState: navMenuReducer,
    rootsState: rootsReducer,
});

function createStore() {
    return configureStore({
        reducer: rootReducer,
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
}

type Store = ReturnType<typeof createStore>;

function withTables(store: Store) {
    store.dispatch(setMultipleTableData({ realyNeedTables: Object.keys(tables), tablesData: tables }));
}

// the menu, the tables and the given roots
function loaded(...roots: RootFullModel[]) {
    return (store: Store) => {
        store.dispatch(setNavMenu(withSearch));
        withTables(store);
        roots.forEach((data) => store.dispatch(setRootById({ rootId: data.root.rootId, data })));
    };
}

function GoTo({ to }: { to: string }) {
    const navigate = useNavigate();
    return (
        <button type="button" onClick={() => navigate(to)}>
            {`გადასვლა ${to}`}
        </button>
    );
}

function renderTree(path: string, seed: (store: Store) => void) {
    const store = createStore();
    seed(store);
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/root/:rootId/:dbrId/:infId/:ivcId" element={<RootDerivationTree />} />
                    <Route path="/root/:rootId/:dbrId/:infId" element={<RootDerivationTree />} />
                    <Route path="/root/:rootId/:dbrId" element={<RootDerivationTree />} />
                    <Route path="/root/:rootId" element={<RootDerivationTree />} />
                </Routes>
                <GoTo to="/root/11872/80" />
                <GoTo to="/root/3000" />
            </MemoryRouter>
        </Provider>
    );
    return { store };
}

const hrefOf = (link: HTMLElement) => decodeURI(link.getAttribute("href") ?? "");

// the text links of the tree (every record has an icon link and a text link) with where they lead
function textLinks() {
    return screen
        .getAllByRole("link")
        .filter((link) => link.textContent?.trim())
        .map((link) => [link.textContent?.replace(/\s+/g, " ").trim(), hrefOf(link)]);
}

const linkTo = (href: string) => screen.getAllByRole("link").filter((link) => hrefOf(link) === href);

function lastParadigm() {
    return mocks.paradigms[mocks.paradigms.length - 1] as ParadigmProps | undefined;
}

describe("RootDerivationTree", () => {
    beforeAll(() => {
        // jsdom does not scroll; the tree scrolls to the record of the address
        Element.prototype.scrollIntoView = vi.fn();
    });

    beforeEach(() => {
        vi.clearAllMocks();
        mocks.paradigms = [];
    });

    describe("loading", () => {
        it("loads the root of the address and the tables it needs", () => {
            renderTree("/root/11872", loaded(sjul));

            expect(mocks.loadRootById).toHaveBeenCalledTimes(1);
            expect(mocks.loadRootById).toHaveBeenCalledWith(11872);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith([
                "Classifiers",
                "DerivationTypes",
                "InflectionTypes",
                "NounPartsOfSpeech",
            ]);
        });

        it("loads a root once, even when the record of the address or the store changes", async () => {
            const { store } = renderTree("/root/11872", loaded(sjul));

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /root/11872/80" }));
            act(() => {
                store.dispatch(setRootById({ rootId: kar.root.rootId, data: kar }));
            });

            expect(mocks.loadRootById).toHaveBeenCalledTimes(1);
        });

        it("loads the other root when the address moves to it", async () => {
            renderTree("/root/11872", loaded(sjul, wer));

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /root/3000" }));

            expect(mocks.loadRootById).toHaveBeenCalledTimes(2);
            expect(mocks.loadRootById).toHaveBeenLastCalledWith(3000);
            expect(screen.getByRole("heading")).toHaveTextContent("ძირი: წერ");
        });

        it("waits for the menu before it loads the root", () => {
            const { store } = renderTree("/root/11872", (s) => {
                withTables(s);
                s.dispatch(setRootById({ rootId: sjul.root.rootId, data: sjul }));
            });

            expect(mocks.loadRootById).not.toHaveBeenCalled();
            expect(screen.queryByRole("heading")).not.toBeInTheDocument();

            act(() => {
                store.dispatch(setNavMenu(withSearch));
            });

            expect(mocks.loadRootById).toHaveBeenCalledTimes(1);
            expect(mocks.loadRootById).toHaveBeenCalledWith(11872);
            expect(screen.getByRole("heading")).toHaveTextContent("ძირი: სჯულ");
        });

        it("shows nothing and loads nothing when the search is not in the menu", () => {
            renderTree("/root/11872/84/95355", (store) => {
                loaded(sjul)(store);
                store.dispatch(setNavMenu(menu("issues")));
            });

            expect(mocks.loadRootById).not.toHaveBeenCalled();
            expect(screen.queryByRole("heading")).not.toBeInTheDocument();
            expect(lastParadigm()).toBeUndefined();
        });

        it.each<[string, (store: Store) => void]>([
            ["the root is", (store) => store.dispatch(setRootLoading(true))],
            ["the master data is", (store) => store.dispatch(setMdWorkingOnLoadingListData(true))],
            [
                "one of the tables is",
                (store) =>
                    store.dispatch(setMdWorkingOnLoadingTablesList({ tableNamesList: ["Classifiers"], switchOn: true })),
            ],
            ["the menu is", (store) => store.dispatch(setMenuLoading(true))],
        ])("waits while %s loading", (_, seed) => {
            renderTree("/root/11872", (store) => {
                loaded(sjul)(store);
                seed(store);
            });

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
            expect(screen.queryByText(/ძირი:/)).not.toBeInTheDocument();
        });

        it("shows the load errors instead of the tree", () => {
            renderTree("/root/11872", (store) => {
                loaded(sjul)(store);
                store.dispatch(setAlertApiLoadError([{ errorCode: "RootNotFound", errorMessage: "ძირი ვერ ჩაიტვირთა" }]));
            });

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
            expect(screen.getByText("ძირი ვერ ჩაიტვირთა")).toBeInTheDocument();
        });

        it("reports a loading problem while the root is not there", () => {
            renderTree("/root/11872", loaded());

            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it.each(Object.keys(tables))("reports a loading problem while %s is missing", (tableName) => {
            renderTree("/root/11872", (store) => {
                store.dispatch(setNavMenu(withSearch));
                const without = Object.fromEntries(Object.entries(tables).filter(([name]) => name !== tableName));
                store.dispatch(setMultipleTableData({ realyNeedTables: Object.keys(without), tablesData: without }));
                store.dispatch(setRootById({ rootId: sjul.root.rootId, data: sjul }));
            });

            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it("shows the root once it arrives", () => {
            const { store } = renderTree("/root/11872", loaded());

            act(() => {
                store.dispatch(setRootById({ rootId: sjul.root.rootId, data: sjul }));
            });

            expect(screen.getByRole("heading")).toHaveTextContent("ძირი: სჯულ");
        });

        it("reports a root without branches", () => {
            renderTree("/root/11872", loaded({ ...sjul, branches: [] }));

            expect(screen.getByRole("heading", { name: "დერივაციის ტოტების ჩატვირთვა ვერ მოხერხდა" })).toBeInTheDocument();
        });

        it("reports a root whose own branch is missing", () => {
            renderTree("/root/11872", loaded({ ...sjul, root: { ...sjul.root, rootFirstBranchId: 999 } }));

            expect(screen.getByRole("heading", { name: "ძირის ტოტის დადგენა ვერ მოხერხდა" })).toBeInTheDocument();
        });
    });

    describe("the tree", () => {
        it("shows the root with its derivations and inflections under their bases", () => {
            renderTree("/root/11872", loaded(sjul));

            expect(textLinks()).toEqual([
                ["ძირი: სჯულ (ქეგლი)", "/rootEdit/11872"],
                ["სჯულ-ი (ქეგლი) [არსებითი სახელი]", "/inflEdit/95355/84/11872"],
                ["თვითსჯულ (ქეგლი)", "/derivEdit/62842/11872"],
                ["თვითსჯულ-ი (ქეგლი) [არსებითი სახელი]", "/inflEdit/53622/62842/11872"],
                ["სჯულის (ქეგლი)", "/derivEdit/80/11872"],
            ]);
        });

        it("links the icons to the records in the tree", () => {
            renderTree("/root/11872", loaded(sjul));

            expect(linkTo("/root/11872")).toHaveLength(1);
            expect(linkTo("/root/11872/84/95355")).toHaveLength(1);
            expect(linkTo("/root/11872/62842")).toHaveLength(1);
            expect(linkTo("/root/11872/62842/53622")).toHaveLength(1);
            expect(linkTo("/root/11872/80")).toHaveLength(1);
        });

        it("colors the icons by the types of the records", () => {
            renderTree("/root/11872", loaded(sjul));

            const colorOf = (href: string) => linkTo(href)[0].querySelector("svg")?.getAttribute("color");
            expect(colorOf("/root/11872")).toBe("Brown");
            expect(colorOf("/root/11872/80")).toBe("Brown");
            expect(colorOf("/root/11872/84/95355")).toBe("Olive");
        });

        it("shows the verb inflections with their compositions", () => {
            renderTree("/root/3000", loaded(wer));

            expect(textLinks()).toEqual([
                ["ძირი: წერ (ქეგლი)", "/rootEdit/3000"],
                ["წერს (ქეგლი)", "/inflEdit/3100/3001/3000"],
                ["(---) (ქეგლი)", "/inflVerbCompEdit/9000/3100/3001/3000"],
            ]);
            expect(linkTo("/root/3000/3001/3100")[0].querySelector("svg")?.getAttribute("color")).toBe("Teal");
            expect(linkTo("/root/3000/3001/3100/9000")[0].querySelector("svg")?.getAttribute("color")).toBe("Lime");
        });

        it("shows the homonym index, the note and the author of an unconfirmed record", () => {
            const root = { ...sjul.root, rootHomonymIndex: 2, rootNote: "არქ." };
            const branches = sjul.branches.map((branch) =>
                branch.dbrId === 80 ? { ...branch, recordStatusId: 0, creator: "nino", classifierId: null } : branch
            );
            renderTree("/root/11872", loaded({ ...sjul, root, branches }));

            expect(screen.getByRole("heading")).toHaveTextContent("ძირი: სჯულ2 არქ. (ქეგლი)");
            expect(screen.getByText("2").tagName).toBe("SUP");
            expect(linkTo("/derivEdit/80/11872")[0]).toHaveTextContent(/^სჯულის\s+\(nino\)$/);
            expect(screen.getByText("(nino)")).toHaveStyle({ color: "rgb(0, 0, 255)" });
        });

        it.each<[string, string[]]>([
            ["/root/11872", ["/root/11872", "/rootEdit/11872"]],
            ["/root/11872/80", ["/root/11872/80", "/derivEdit/80/11872"]],
            ["/root/11872/84/95355", ["/root/11872/84/95355", "/inflEdit/95355/84/11872"]],
            ["/root/3000/3001/3100", ["/root/3000/3001/3100", "/inflEdit/3100/3001/3000"]],
            ["/root/3000/3001/3100/9000", ["/root/3000/3001/3100/9000", "/inflVerbCompEdit/9000/3100/3001/3000"]],
        ])("lights up the record of %s", (path, hrefs) => {
            renderTree(path, loaded(sjul, wer));

            const lit = screen
                .getAllByRole("link")
                .filter((link) => link.classList.contains("backLigth"))
                .map(hrefOf);
            expect(lit).toEqual(hrefs);
            expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
        });
    });

    describe("the paradigm", () => {
        it("is not shown for a root or a derivation", () => {
            renderTree("/root/11872/80", loaded(sjul));

            expect(screen.queryByText("პარადიგმა")).not.toBeInTheDocument();
        });

        it("is shown for the inflection of the address", () => {
            renderTree("/root/11872/84/95355", loaded(sjul));

            expect(screen.getAllByText("პარადიგმა")).toHaveLength(1);
            expect(lastParadigm()).toEqual({ InflectionIdentifier: 95355 });
        });

        it("is shown for the verb composition of the address", () => {
            renderTree("/root/3000/3001/3100/9000", loaded(wer));

            expect(screen.getAllByText("პარადიგმა")).toHaveLength(1);
            expect(lastParadigm()).toEqual({ InflectionIdentifier: 9000, InflectionVerbComposition: true });
            expect(mocks.paradigms).not.toContainEqual({ InflectionIdentifier: 3100 });
        });
    });
});
