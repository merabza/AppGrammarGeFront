//BaseSearch.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import alertReducer, { setAlertApiLoadError } from "../appcarcass/redux/slices/alertSlice";
import navMenuReducer, { setMenuLoading, setNavMenu } from "../appcarcass/redux/slices/navMenuSlice";
import type { IMainMenuModel, IMenuItmModel } from "../appcarcass/redux/types/userRightsTypes";
import rootsReducer, { SetBasesForPages, setBasesCount } from "../redux/slices/rootsSlice";
import type { BaseLinkType } from "../redux/types/rootsTypes";
import type BaseLink from "./BaseLink";
import BaseSearch from "./BaseSearch";

const mocks = vi.hoisted(() => ({
    loadBasesByPages: vi.fn(),
    // what the hook reports; every test starts with it false
    status: { isLoadingBases: false },
    // the props the page gave the replaced base links, in the order they were rendered last
    links: [] as unknown[],
}));

vi.mock("./RootsHooks/useBasesByPages", () => ({
    useBasesByPages: () => [mocks.loadBasesByPages, mocks.status.isLoadingBases],
}));
// The base links are replaced: the tests read the props the page gives them
vi.mock("./BaseLink", () => ({
    default: (props: unknown) => {
        mocks.links.push(props);
        const { item } = props as ComponentProps<typeof BaseLink>;
        return <span>{`ფუძე ${item.baseLink.dbrBaseName}`}</span>;
    },
}));

type BaseLinkProps = ComponentProps<typeof BaseLink>;

function menuItem(menLinkKey: string): IMenuItmModel {
    return {
        menId: 1,
        menKey: menLinkKey,
        menName: menLinkKey,
        menValue: null,
        menGroupId: 1,
        sortId: 1,
        menLinkKey,
        menIconName: null,
        create: false,
        update: false,
        delete: false,
        confirm: false,
    };
}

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
                menu: menLinkKeys.map(menuItem),
            },
        ],
    };
}

const withSearch = menu("issues", "basesearch");

function base(dbrId: number, dbrBaseName: string): BaseLinkType {
    return { dbrId, dbrBaseName, roots: [] };
}

const rootReducer = combineReducers({
    alertState: alertReducer,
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

function GoTo({ to }: { to: string }) {
    const navigate = useNavigate();
    return (
        <button type="button" onClick={() => navigate(to)}>
            {`გადასვლა ${to}`}
        </button>
    );
}

// seed: what the store holds before the page opens; by default the page is in the menu
function renderPage(path: string, seed: (store: Store) => void = (store) => store.dispatch(setNavMenu(withSearch))) {
    const store = createStore();
    seed(store);
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/basesearch/:baseName/:page" element={<BaseSearch />} />
                    <Route path="/basesearch/:baseName" element={<BaseSearch />} />
                    <Route path="/basesearch" element={<BaseSearch />} />
                </Routes>
                <GoTo to="/basesearch/სჯ/2" />
                <GoTo to="/basesearch/სჯ" />
                <GoTo to="/basesearch/თვ" />
            </MemoryRouter>
        </Provider>
    );
    return { store };
}

// the bases of the search სჯ: their count and the first page
function withBases(count: number, pagekey = "სჯ_30_1", bases = [base(80, "სჯულის"), base(84, "სჯულ")]) {
    return (store: Store) => {
        store.dispatch(setNavMenu(withSearch));
        store.dispatch(setBasesCount({ searchValue: "სჯ", data: count }));
        store.dispatch(SetBasesForPages({ pagekey, data: bases }));
    };
}

// the texts of the paging links and the pages they lead to
function pageLinks() {
    return screen
        .queryAllByRole("link")
        .map((link) => [link.textContent, decodeURI(link.getAttribute("href") ?? "")]);
}

const currentPageLink = () => document.querySelector("strong > a")?.textContent;

describe("BaseSearch", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.status.isLoadingBases = false;
        mocks.links = [];
    });

    describe("loading", () => {
        it("loads the first page of the base of the address", () => {
            renderPage("/basesearch/სჯ");

            expect(mocks.loadBasesByPages).toHaveBeenCalledTimes(1);
            expect(mocks.loadBasesByPages).toHaveBeenCalledWith("სჯ", 30, 1, "სჯ_30_1");
        });

        it("loads the page of the address", () => {
            renderPage("/basesearch/სჯ/3");

            expect(mocks.loadBasesByPages).toHaveBeenCalledWith("სჯ", 30, 3, "სჯ_30_3");
        });

        it("loads a page once, even when what it shows changes", () => {
            const { store } = renderPage("/basesearch/სჯ");

            act(() => withBases(40)(store));

            expect(mocks.loadBasesByPages).toHaveBeenCalledTimes(1);
        });

        it("loads the other page when the address moves to it", async () => {
            renderPage("/basesearch/სჯ");
            const user = userEvent.setup();

            await user.click(screen.getByRole("button", { name: "გადასვლა /basesearch/სჯ/2" }));
            expect(mocks.loadBasesByPages).toHaveBeenLastCalledWith("სჯ", 30, 2, "სჯ_30_2");

            await user.click(screen.getByRole("button", { name: "გადასვლა /basesearch/თვ" }));
            expect(mocks.loadBasesByPages).toHaveBeenLastCalledWith("თვ", 30, 1, "თვ_30_1");

            await user.click(screen.getByRole("button", { name: "გადასვლა /basesearch/სჯ" }));
            expect(mocks.loadBasesByPages).toHaveBeenLastCalledWith("სჯ", 30, 1, "სჯ_30_1");
            expect(mocks.loadBasesByPages).toHaveBeenCalledTimes(4);
        });

        it("does not load anything without a base", () => {
            renderPage("/basesearch");

            expect(mocks.loadBasesByPages).not.toHaveBeenCalled();
            expect(screen.queryByRole("heading")).not.toBeInTheDocument();
        });

        it("waits for the menu before it loads anything", () => {
            const { store } = renderPage("/basesearch/სჯ", () => {});

            expect(mocks.loadBasesByPages).not.toHaveBeenCalled();
            expect(screen.queryByRole("heading")).not.toBeInTheDocument();

            act(() => {
                store.dispatch(setNavMenu(withSearch));
            });

            expect(mocks.loadBasesByPages).toHaveBeenCalledTimes(1);
            expect(mocks.loadBasesByPages).toHaveBeenCalledWith("სჯ", 30, 1, "სჯ_30_1");
        });

        it("does not load anything when the search is not in the menu", () => {
            renderPage("/basesearch/სჯ", (store) => store.dispatch(setNavMenu(menu("issues"))));

            expect(mocks.loadBasesByPages).not.toHaveBeenCalled();
            expect(screen.queryByRole("heading")).not.toBeInTheDocument();
        });

        it.each<[string, (store: Store) => void, boolean]>([
            ["the bases are", (store) => store.dispatch(setNavMenu(withSearch)), true],
            [
                "the menu is",
                (store) => {
                    store.dispatch(setNavMenu(withSearch));
                    store.dispatch(setMenuLoading(true));
                },
                false,
            ],
        ])("waits while %s loading", (_, seed, isLoadingBases) => {
            mocks.status.isLoadingBases = isLoadingBases;
            renderPage("/basesearch/სჯ", seed);

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
        });

        it("shows the load errors instead of the bases", () => {
            renderPage("/basesearch/სჯ", (store) => {
                withBases(40)(store);
                store.dispatch(setAlertApiLoadError([{ errorCode: "BasesNotLoaded", errorMessage: "ფუძეები ვერ ჩაიტვირთა" }]));
            });

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
            expect(screen.getByText("ფუძეები ვერ ჩაიტვირთა")).toBeInTheDocument();
            expect(screen.queryByText("ფუძე სჯულის")).not.toBeInTheDocument();
        });
    });

    describe("the bases", () => {
        it("says that the base was not found", () => {
            renderPage("/basesearch/სჯ");

            expect(screen.getByRole("heading")).toHaveTextContent("ფუძე სახელით სჯ არ მოიძებნა");
        });

        it("says that the base was not found when there are none", () => {
            renderPage("/basesearch/სჯ", withBases(0));

            expect(screen.getByRole("heading")).toHaveTextContent("ფუძე სახელით სჯ არ მოიძებნა");
        });

        it("shows the bases of the page with the searched text", () => {
            renderPage("/basesearch/სჯ", withBases(2));

            expect(screen.getByRole("heading")).toHaveTextContent("ფუძეების ძებნა: სჯ გვერდი: 1");
            expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
                "ფუძე სჯულის",
                "ფუძე სჯულ",
            ]);
            const links = mocks.links.slice(-2) as BaseLinkProps[];
            expect(links.map((link) => link.item)).toEqual([
                { baseLink: base(80, "სჯულის"), searchVal: "სჯ" },
                { baseLink: base(84, "სჯულ"), searchVal: "სჯ" },
            ]);
            expect(links.map((link) => link.viewLinks)).toEqual([true, true]);
        });

        it("shows one found base without page links or a stray 0", () => {
            renderPage("/basesearch/სჯ", withBases(1, "სჯ_30_1", [base(80, "სჯულის")]));

            expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["ფუძე სჯულის"]);
            expect(pageLinks()).toEqual([]);
            expect(document.getElementById("base-search")?.textContent).toBe("ფუძე სჯულის");
        });

        it("shows no bases while the page has not arrived", () => {
            renderPage("/basesearch/სჯ/2", withBases(40));

            expect(screen.getByRole("heading")).toHaveTextContent("ფუძეების ძებნა: სჯ გვერდი: 2");
            expect(screen.queryAllByRole("listitem")).toEqual([]);
        });
    });

    describe("paging", () => {
        it("offers every page of a short search around the current one", () => {
            renderPage("/basesearch/სჯ/2", withBases(100, "სჯ_30_2"));

            expect(pageLinks()).toEqual([
                ["<", "/basesearch/სჯ/1"],
                ["1", "/basesearch/სჯ/1"],
                ["2", "/basesearch/სჯ/2"],
                ["3", "/basesearch/სჯ/3"],
                ["4", "/basesearch/სჯ/4"],
                [">", "/basesearch/სჯ/3"],
            ]);
            expect(currentPageLink()).toBe("2");
        });

        it("offers neither the previous page on the first page nor the next one on the last", () => {
            renderPage("/basesearch/სჯ", withBases(31));

            expect(pageLinks().map(([text]) => text)).toEqual(["1", "2", ">"]);
        });

        it("offers one page for a search that fits on it", () => {
            renderPage("/basesearch/სჯ", withBases(30));

            expect(pageLinks()).toEqual([["1", "/basesearch/სჯ/1"]]);
            expect(currentPageLink()).toBe("1");
        });

        it.each<[number, string[]]>([
            [1, ["1", "2", "3", "4", "5", "6", "7", "8", "9", ">"]],
            [4, ["<", "1", "2", "3", "4", "5", "6", "7", "8", "9", ">"]],
            [10, ["<", "6", "7", "8", "9", "10", "11", "12", "13", "14", ">"]],
            [17, ["<", "12", "13", "14", "15", "16", "17", "18", "19", "20", ">"]],
            [20, ["<", "12", "13", "14", "15", "16", "17", "18", "19", "20"]],
        ])("offers nine pages around page %i of a long search", (page, texts) => {
            // 600 bases make 20 pages
            renderPage(`/basesearch/სჯ/${page}`, withBases(600, `სჯ_30_${page}`));

            expect(pageLinks().map(([text]) => text)).toEqual(texts);
            expect(currentPageLink()).toBe(String(page));
        });

        it("opens and loads the page of a clicked link", async () => {
            renderPage("/basesearch/სჯ", withBases(100));

            await userEvent.setup().click(screen.getByRole("link", { name: "3" }));

            expect(screen.getByRole("heading")).toHaveTextContent("ფუძეების ძებნა: სჯ გვერდი: 3");
            expect(mocks.loadBasesByPages).toHaveBeenLastCalledWith("სჯ", 30, 3, "სჯ_30_3");
        });
    });
});
