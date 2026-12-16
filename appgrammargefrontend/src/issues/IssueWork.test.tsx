//IssueWork.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type GridView from "../appcarcass/grid/GridView";
import type { IGridColumn, IRowsData } from "../appcarcass/grid/GridViewTypes";
import alertReducer, { setAlertApiLoadError } from "../appcarcass/redux/slices/alertSlice";
import issuesReducer, { setOneIssue, setOneIssueDetails } from "../redux/slices/issuesSlice";
import type { OneIssueFullModel } from "../redux/types/issuesTypes";
import IssueWork from "./IssueWork";

const mocks = vi.hoisted(() => ({
    checkLoadOneIssueById: vi.fn(),
    getIssueDetailsRowsData: vi.fn(),
    rootsColumns: vi.fn(),
    notesColumns: vi.fn(),
    derivationBranchesColumns: vi.fn(),
    inflectionsColumns: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { oneIssueLoading: false, loadingIssueDetails: false },
    // the props the page gave the replaced grids, in the order they were rendered last
    grids: [] as unknown[],
}));

vi.mock("./useCheckLoadOneIssueById", () => ({
    useCheckLoadOneIssueById: () => [mocks.checkLoadOneIssueById, mocks.status.oneIssueLoading],
}));
vi.mock("../redux/api/issuesApi", () => ({
    useLazyGetIssueDetailsRowsDataQuery: () => [
        mocks.getIssueDetailsRowsData,
        { isLoading: mocks.status.loadingIssueDetails },
    ],
}));
vi.mock("./IssueDetailRootsGridColumns", () => ({
    useIssueDetailRootsGridColumns: () => [mocks.rootsColumns],
}));
vi.mock("./IssueDetailNotesGridColumns", () => ({
    useIssueDetailNotesGridColumns: () => [mocks.notesColumns],
}));
vi.mock("./IssueDetailDerivationBranchesGridColumns", () => ({
    useIssueDetailDerivationBranchesGridColumns: () => [mocks.derivationBranchesColumns],
}));
vi.mock("./IssueDetailInflectionsGridColumns", () => ({
    useIssueDetailInflectionsGridColumns: () => [mocks.inflectionsColumns],
}));
// The grids are replaced: the tests read the props the page gives them
vi.mock("../appcarcass/grid/GridView", () => ({
    default: (props: unknown) => {
        mocks.grids.push(props);
        return <div>ცხრილი</div>;
    },
}));

type GridProps = ComponentProps<typeof GridView>;

const columns = (caption: string) => [{ caption, fieldName: caption }] as IGridColumn[];

// the props of the grids of the last render, one per detail type
function lastGrids(count: number) {
    return mocks.grids.slice(-count) as GridProps[];
}

// issue 7 has notes and derivations, but no roots or inflections
function issue(changes: Partial<OneIssueFullModel> = {}): OneIssueFullModel {
    return {
        issId: 7,
        issTitle: "არასწორი ფუძე",
        issDescription: "ფუძე სჯულ არასწორად იყოფა",
        issCreateDate: "2026-12-01T10:20:30",
        issUpdateDate: "2026-12-02T11:21:31",
        issCreatorUserName: "merab",
        issAssignedUserName: "nino",
        issueKindName: "შეცდომა",
        issuePriorityName: "მაღალი",
        issueStatusName: "ახალი",
        detailsCounts: { notes: 2, derivationBranches: 3, roots: 0 },
        ...changes,
    };
}

const notesRows = { allRowsCount: 2, rows: [] } as unknown as IRowsData;

const rootReducer = combineReducers({ alertState: alertReducer, issuesState: issuesReducer });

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

// seed: what the store holds before the page opens
function renderPage(path: string, seed: (store: Store) => void = () => {}) {
    const store = createStore();
    seed(store);
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/issuework/:issueId" element={<IssueWork />} />
                    <Route path="/issuework" element={<IssueWork />} />
                </Routes>
                <GoTo to="/issuework/8" />
            </MemoryRouter>
        </Provider>
    );
    return { store };
}

function withIssue(oneIssue: OneIssueFullModel = issue()) {
    return (store: Store) => {
        store.dispatch(setOneIssue(oneIssue));
        store.dispatch(setOneIssueDetails({ issueId: oneIssue.issId, detName: "notes", data: notesRows }));
    };
}

describe("IssueWork", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.assign(mocks.status, { oneIssueLoading: false, loadingIssueDetails: false });
        mocks.grids = [];
        mocks.rootsColumns.mockReturnValue(columns("ძირი"));
        mocks.notesColumns.mockReturnValue(columns("შენიშვნა"));
        mocks.derivationBranchesColumns.mockReturnValue(columns("დერივაცია"));
        mocks.inflectionsColumns.mockReturnValue(columns("ფლექსია"));
    });

    describe("loading", () => {
        it("loads the issue of the address once", () => {
            const { store } = renderPage("/issuework/7");

            act(() => withIssue()(store));

            expect(mocks.checkLoadOneIssueById).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadOneIssueById).toHaveBeenCalledWith(7);
        });

        it("loads the other issue when the address moves to it", async () => {
            renderPage("/issuework/7", withIssue());

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /issuework/8" }));

            expect(mocks.checkLoadOneIssueById).toHaveBeenCalledTimes(2);
            expect(mocks.checkLoadOneIssueById).toHaveBeenLastCalledWith(8);
        });

        it("does not load anything without an issue id and reports a loading problem", () => {
            renderPage("/issuework");

            expect(mocks.checkLoadOneIssueById).not.toHaveBeenCalled();
            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it.each<[string, Partial<typeof mocks.status>]>([
            ["the issue is", { oneIssueLoading: true }],
            ["the issue details are", { loadingIssueDetails: true }],
        ])("waits while %s loading", (_, status) => {
            Object.assign(mocks.status, status);
            renderPage("/issuework/7", withIssue());

            expect(screen.getByText("მიმდინარეობს ჩატვირთვა...")).toBeInTheDocument();
            expect(screen.queryByText("საკითხი:")).not.toBeInTheDocument();
        });

        it("reports a loading problem while the issue is not there", () => {
            renderPage("/issuework/7");

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
            expect(screen.queryByText("საკითხი:")).not.toBeInTheDocument();
        });

        it("shows the load errors with the loading problem", () => {
            renderPage("/issuework/7", (store) =>
                store.dispatch(setAlertApiLoadError([{ errorCode: "IssueNotFound", errorMessage: "საკითხი ვერ მოიძებნა" }]))
            );

            expect(screen.getByText("საკითხი ვერ მოიძებნა")).toBeInTheDocument();
        });

        it("shows the issue once it arrives", () => {
            const { store } = renderPage("/issuework/7");

            act(() => withIssue()(store));

            expect(screen.getByRole("heading", { level: 5 })).toHaveTextContent("საკითხი: #7-არასწორი ფუძე");
        });
    });

    describe("the issue", () => {
        it("shows its title, people and dates", () => {
            renderPage("/issuework/7", withIssue());

            expect(screen.getByRole("heading", { level: 5 })).toHaveTextContent("საკითხი: #7-არასწორი ფუძე");
            const people = screen.getByRole("heading", { level: 6 });
            expect(people).toHaveTextContent("ავტორი: merab.");
            expect(people).toHaveTextContent("მიწერა: nino");
            expect(people).toHaveTextContent("შეიქმნა: 2026-12-01T10:20:30.");
            expect(people).toHaveTextContent("განახლება: 2026-12-02T11:21:31.");
        });

        it("says when the issue is assigned to nobody", () => {
            renderPage("/issuework/7", withIssue(issue({ issAssignedUserName: null })));

            expect(screen.getByRole("heading", { level: 6 })).toHaveTextContent(
                "მიწერა: საკითხი არავისზე არ არის მიწერილი"
            );
        });

        it("shows the description, the kind, the priority and the status", () => {
            renderPage("/issuework/7", withIssue());

            expect(screen.getByText("მოკლე აღწერა:").parentElement).toHaveTextContent(
                "მოკლე აღწერა: ფუძე სჯულ არასწორად იყოფა"
            );
            const kind = screen.getByText("საკითხის ტიპი:").parentElement;
            expect(kind).toHaveTextContent("საკითხის ტიპი: შეცდომა");
            expect(kind).toHaveTextContent("პრიორიტეტი: მაღალი");
            expect(kind).toHaveTextContent("სტატუსი: ახალი");
        });

        it("leaves out an empty description", () => {
            renderPage("/issuework/7", withIssue(issue({ issDescription: null })));

            expect(screen.queryByText("მოკლე აღწერა:")).not.toBeInTheDocument();
        });
    });

    describe("the details", () => {
        it("shows a counted grid for each kind of detail the issue has", () => {
            renderPage("/issuework/7", withIssue());

            expect(screen.getByText("შენიშვნები:").parentElement).toHaveTextContent("შენიშვნები: 2");
            expect(screen.getByText("დერივაცია:").parentElement).toHaveTextContent("დერივაცია: 3");
            expect(screen.queryByText("ძირები:")).not.toBeInTheDocument();
            expect(screen.queryByText("ფლექსია:")).not.toBeInTheDocument();
            expect(screen.getAllByText("ცხრილი")).toHaveLength(2);
        });

        it("gives each grid the columns of its kind for the issue and its rows", () => {
            renderPage("/issuework/7", withIssue());

            const [notes, derivations] = lastGrids(2);
            expect(notes.columns).toEqual(columns("შენიშვნა"));
            expect(notes.rowsData).toEqual(notesRows);
            expect(notes.showCountColumn).toBe(true);
            expect(derivations.columns).toEqual(columns("დერივაცია"));
            expect(derivations.rowsData).toBeUndefined();
            expect(mocks.rootsColumns).toHaveBeenCalledWith(7);
            expect(mocks.notesColumns).toHaveBeenCalledWith(7);
            expect(mocks.derivationBranchesColumns).toHaveBeenCalledWith(7);
            expect(mocks.inflectionsColumns).toHaveBeenCalledWith(7);
        });

        it("does not show a grid whose rows have arrived as loading", () => {
            renderPage("/issuework/7", withIssue());

            expect(lastGrids(2)[0].loading).toBe(false);
        });

        it("asks for the rows of a grid with the issue, the kind and the paging", () => {
            renderPage("/issuework/7", withIssue());
            const sortByFields = [{ fieldName: "isdId", ascending: true }];
            const filterFields = [{ fieldName: "checked", value: "true" }];

            lastGrids(2)[1].onLoadRows?.(30, 10, sortByFields, filterFields);

            expect(mocks.getIssueDetailsRowsData).toHaveBeenCalledWith({
                issueId: 7,
                detName: "derivationBranches",
                filterSortRequest: { offset: 30, rowsCount: 10, filterFields, sortByFields },
            });
        });
    });
});
