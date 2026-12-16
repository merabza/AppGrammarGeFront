//Paradigm.test.tsx

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setAlertApiLoadError } from "../appcarcass/redux/slices/alertSlice";
import type { Pronoun } from "../masterData/mdTypes";
import {
    rootsSlice,
    setParadigm,
    showFormulas,
    showhyphens,
    swithcIspMorphemeNom,
} from "../redux/slices/rootsSlice";
import type { ParadigmModel, SamplePositionModel, WordModel } from "../redux/types/rootsTypes";
import { createTestStore, type TestStore, type TestStoreOptions } from "../testUtils/testStore";
import Paradigm from "./Paradigm";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    getParadigm: vi.fn(),
    getVerbCompositionParadigm: vi.fn(),
    saveParadigmSamplePositions: vi.fn(),
    saveVerbCompositionParadigmSamplePositions: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: {
        isParadigmLoading: false,
        isVerbCompositionParadigmLoading: false,
        savingParadigmSamplePositions: false,
    },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../redux/api/rootsApi", () => ({
    useLazyGetParadigmQuery: () => [mocks.getParadigm, { isLoading: mocks.status.isParadigmLoading }],
    useLazyGetVerbCompositionParadigmQuery: () => [
        mocks.getVerbCompositionParadigm,
        { isLoading: mocks.status.isVerbCompositionParadigmLoading },
    ],
    useSaveParadigmSamplePositionsMutation: () => [
        mocks.saveParadigmSamplePositions,
        { isLoading: mocks.status.savingParadigmSamplePositions },
    ],
    useSaveVerbCompositionParadigmSamplePositionsMutation: () => [
        mocks.saveVerbCompositionParadigmSamplePositions,
        { isLoading: false },
    ],
}));

type Props = ComponentProps<typeof Paradigm>;

const pronouns: Pronoun[] = [
    { prnId: 11, prnKey: "me", prnName: "მე", sortId: 1 },
    { prnId: 12, prnKey: "shen", prnName: "შენ", sortId: 2 },
    { prnId: 13, prnKey: "is", prnName: "ის", sortId: 3 },
];

function word(sequentialNumber: number, morphemes: string[], changes: Partial<WordModel> = {}): WordModel {
    return {
        morphemes,
        pronouns: [],
        formulaView: `ფორმულა ${sequentialNumber}`,
        sequentialNumber,
        allowIsp: false,
        ...changes,
    };
}

// the paradigm of სჯულ-ი: two segments, the first word is its sample
function paradigm(samplePositions: SamplePositionModel[] = [{ segmentId: 1, sequentialNumber: 1 }]): ParadigmModel {
    return {
        notes: null,
        nounParadigmId: 22,
        verbParadigmId: null,
        inflectionId: 95355,
        segments: [
            {
                header: "მხოლობითი",
                segmentId: 1,
                words: [
                    word(1, ["სჯულ", "ი"], { pronouns: [3], allowIsp: true }),
                    word(2, ["სჯულ", "ს"]),
                    word(3, ["სჯულ", "ით"], { allowIsp: true }),
                ],
            },
            { header: null, segmentId: 2, words: [word(1, ["სჯულ", "ებ", "ი"], { pronouns: [1, 2] })] },
        ],
        samplePositions,
        ispMorphemes: [],
    };
}

const sampleSaver = { userName: "merab", appClaims: ["SaveSamples"] };

function renderParadigm(props: Props, options: TestStoreOptions = {}, seed: (store: TestStore) => void = () => {}) {
    const store = createTestStore({ user: sampleSaver, tables: { Pronouns: pronouns }, ...options });
    seed(store);
    const result = render(
        <Provider store={store}>
            <Paradigm {...props} />
        </Provider>
    );
    return {
        store,
        rerender: (newProps: Props) =>
            result.rerender(
                <Provider store={store}>
                    <Paradigm {...newProps} />
                </Provider>
            ),
    };
}

const withParadigm =
    (loaded: ParadigmModel = paradigm()) =>
    (store: TestStore) =>
        store.dispatch(setParadigm(loaded));

// the words are the items of the numbered lists; their parts are separated by non-breaking spaces
const words = () => screen.getAllByRole("listitem").filter((item) => item.parentElement?.tagName === "OL");
const textOf = (item: HTMLElement) => item.textContent?.replace(/[\s\u00a0]+/g, " ").trim();
const wordTexts = () => words().map(textOf);
const markedWords = () => words().filter((item) => item.classList.contains("backLigth")).map(textOf);
const wordByText = (text: string) => words().find((item) => item.textContent?.startsWith(text)) as HTMLElement;

async function confirmSave(answer: "დიახ" | "არა") {
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /შენახვა/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("ნიმუშების პოზიციების შენახვა")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: answer }));
}

describe("Paradigm", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.assign(mocks.status, {
            isParadigmLoading: false,
            isVerbCompositionParadigmLoading: false,
            savingParadigmSamplePositions: false,
        });
    });

    describe("loading", () => {
        it("loads the paradigm of the inflection and the pronouns", () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());

            expect(mocks.getParadigm).toHaveBeenCalledTimes(1);
            expect(mocks.getParadigm).toHaveBeenCalledWith(95355);
            expect(mocks.getVerbCompositionParadigm).not.toHaveBeenCalled();
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(["Pronouns"]);
        });

        it("loads the paradigm of the verb composition", () => {
            renderParadigm({ InflectionIdentifier: 9000, InflectionVerbComposition: true }, {}, withParadigm());

            expect(mocks.getVerbCompositionParadigm).toHaveBeenCalledTimes(1);
            expect(mocks.getVerbCompositionParadigm).toHaveBeenCalledWith(9000);
            expect(mocks.getParadigm).not.toHaveBeenCalled();
        });

        it("loads a paradigm once while the id and the type stay the same", () => {
            const { store, rerender } = renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());

            rerender({ InflectionIdentifier: 95355 });
            act(() => {
                store.dispatch(setParadigm(paradigm([])));
            });

            expect(mocks.getParadigm).toHaveBeenCalledTimes(1);
        });

        it("loads the other paradigm when the id changes", () => {
            const { rerender } = renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());

            rerender({ InflectionIdentifier: 53622 });

            expect(mocks.getParadigm).toHaveBeenCalledTimes(2);
            expect(mocks.getParadigm).toHaveBeenLastCalledWith(53622);
        });

        it("loads the verb composition paradigm when the type changes", () => {
            const { rerender } = renderParadigm({ InflectionIdentifier: 3100 }, {}, withParadigm());

            rerender({ InflectionIdentifier: 3100, InflectionVerbComposition: true });

            expect(mocks.getParadigm).toHaveBeenCalledTimes(1);
            expect(mocks.getVerbCompositionParadigm).toHaveBeenCalledWith(3100);
        });

        it.each<[string, Partial<typeof mocks.status>]>([
            ["paradigm", { isParadigmLoading: true }],
            ["verb composition paradigm", { isVerbCompositionParadigmLoading: true }],
        ])("waits while the %s is loading", (_, status) => {
            Object.assign(mocks.status, status);
            renderParadigm({ InflectionIdentifier: 95355 });

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
        });

        it("reports a loading problem when there is no paradigm", () => {
            renderParadigm({ InflectionIdentifier: 95355 });

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა 2" })).toBeInTheDocument();
        });

        it("reports a loading problem while the pronouns are missing", () => {
            renderParadigm({ InflectionIdentifier: 95355 }, { tables: {} }, withParadigm());

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა 2" })).toBeInTheDocument();
            expect(screen.queryByText("მხოლობითი")).not.toBeInTheDocument();
        });

        it("shows the load errors instead of the paradigm", () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, (store) => {
                withParadigm()(store);
                store.dispatch(setAlertApiLoadError([{ errorCode: "NoParadigm", errorMessage: "პარადიგმა ვერ ჩაიტვირთა" }]));
            });

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა 1" })).toBeInTheDocument();
            expect(screen.getByText("პარადიგმა ვერ ჩაიტვირთა")).toBeInTheDocument();
            expect(screen.queryByText("მხოლობითი")).not.toBeInTheDocument();
        });

        it("shows a spinner while the paradigm is being reloaded", () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, (store) => {
                withParadigm()(store);
                store.dispatch(rootsSlice.actions.setinflectionWorkingOnLoadParadigm(true));
            });

            expect(screen.getAllByRole("status", { hidden: true })).toHaveLength(1);
            expect(screen.getByText("მხოლობითი")).toBeInTheDocument();
        });
    });

    describe("the words", () => {
        it("shows the segments and their words with the pronouns", () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());

            expect(screen.getByRole("heading", { name: "მხოლობითი" })).toBeInTheDocument();
            expect(screen.getAllByRole("heading")).toHaveLength(1);
            expect(wordTexts()).toEqual(["სჯული ის (ნიმუში 1)", "სჯულს", "სჯულით", "სჯულები მე შენ"]);
        });

        it("shows the formulas when they are switched on", () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, (store) => {
                withParadigm()(store);
                store.dispatch(showFormulas(true));
            });

            expect(wordTexts()[1]).toBe("სჯულს ფორმულა 2");
        });

        it("joins the morphemes with hyphens and adds none after the last one", () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, (store) => {
                withParadigm()(store);
                store.dispatch(showhyphens(true));
            });

            expect(wordTexts()).toEqual(["სჯულ-ი ის (ნიმუში 1)", "სჯულ-ს", "სჯულ-ით", "სჯულ-ებ-ი მე შენ"]);
        });

        it("shows the notes of the paradigm", () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm({ ...paradigm(), notes: "შენიშვნა" }));

            expect(screen.getByText("შენიშვნა")).toBeInTheDocument();
            expect(screen.queryByText("paradigm.notes")).not.toBeInTheDocument();
        });

        it("shows only the words that allow the particle when one is chosen", () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, (store) => {
                withParadigm()(store);
                store.dispatch(swithcIspMorphemeNom(1));
            });

            expect(wordTexts()).toEqual(["სჯული ის (ნიმუში 1)", "სჯულით"]);
        });
    });

    describe("samples", () => {
        it("marks the samples of the loaded paradigm by their number", () => {
            renderParadigm(
                { InflectionIdentifier: 95355 },
                {},
                withParadigm(
                    paradigm([
                        { segmentId: 2, sequentialNumber: 1 },
                        { segmentId: 1, sequentialNumber: 3 },
                    ])
                )
            );

            expect(markedWords()).toEqual(["სჯულით (ნიმუში 2)", "სჯულები მე შენ (ნიმუში 1)"]);
        });

        it("marks and unmarks a clicked word", async () => {
            const user = userEvent.setup();
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());

            await user.click(wordByText("სჯულს"));
            expect(wordByText("სჯულს")).toHaveClass("backLigth");
            expect(wordByText("სჯულს")).toHaveTextContent("(ნიმუში 2)");

            await user.click(wordByText("სჯული"));
            expect(wordByText("სჯული")).toHaveClass("word");
            expect(wordByText("სჯულს")).toHaveTextContent("(ნიმუში 1)");
        });

        it("keeps the last three samples", async () => {
            const user = userEvent.setup();
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());

            await user.click(wordByText("სჯულს"));
            await user.click(wordByText("სჯულით"));
            await user.click(wordByText("სჯულები"));

            expect(wordByText("სჯული")).toHaveClass("word");
            expect(wordByText("სჯულს")).toHaveTextContent("(ნიმუში 1)");
            expect(wordByText("სჯულით")).toHaveTextContent("(ნიმუში 2)");
            expect(wordByText("სჯულები")).toHaveTextContent("(ნიმუში 3)");
        });

        it("clears the samples", async () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());

            await userEvent.setup().click(screen.getByRole("button", { name: /გასუფთავება/ }));

            expect(markedWords()).toEqual([]);
        });

        it("takes the samples of a newly loaded paradigm instead of the changed ones", async () => {
            const { store } = renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());
            await userEvent.setup().click(wordByText("სჯულს"));

            act(() => {
                store.dispatch(setParadigm(paradigm([{ segmentId: 1, sequentialNumber: 3 }])));
            });

            expect(wordByText("სჯული")).toHaveClass("word");
            expect(wordByText("სჯულს")).toHaveClass("word");
            expect(wordByText("სჯულით")).toHaveTextContent("(ნიმუში 1)");
        });

        it("saves the samples of the inflection after the question", async () => {
            const user = userEvent.setup();
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());
            await user.click(wordByText("სჯულით"));

            await confirmSave("დიახ");

            expect(mocks.saveParadigmSamplePositions).toHaveBeenCalledWith({
                infId: 95355,
                samples: [
                    { segmentId: 1, sequentialNumber: 1 },
                    { segmentId: 1, sequentialNumber: 3 },
                ],
            });
            expect(mocks.saveVerbCompositionParadigmSamplePositions).not.toHaveBeenCalled();
        });

        it("saves the samples of the verb composition after the question", async () => {
            renderParadigm({ InflectionIdentifier: 9000, InflectionVerbComposition: true }, {}, withParadigm());

            await confirmSave("დიახ");

            expect(mocks.saveVerbCompositionParadigmSamplePositions).toHaveBeenCalledWith({
                ivcId: 9000,
                samples: [{ segmentId: 1, sequentialNumber: 1 }],
            });
            expect(mocks.saveParadigmSamplePositions).not.toHaveBeenCalled();
        });

        it("saves the cleared samples as none", async () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());
            await userEvent.setup().click(screen.getByRole("button", { name: /გასუფთავება/ }));

            await confirmSave("დიახ");

            expect(mocks.saveParadigmSamplePositions).toHaveBeenCalledWith({ infId: 95355, samples: [] });
        });

        it("does not save when the question is answered no", async () => {
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());

            await confirmSave("არა");

            expect(mocks.saveParadigmSamplePositions).not.toHaveBeenCalled();
        });

        it("shows a spinner on the save button while saving", () => {
            mocks.status.savingParadigmSamplePositions = true;
            renderParadigm({ InflectionIdentifier: 95355 }, {}, withParadigm());

            expect(within(screen.getByRole("button", { name: /შენახვა/ })).getByRole("status", { hidden: true })).toBeInTheDocument();
        });

        it.each([
            ["a user without the right", { userName: "nino", appClaims: ["Edit"] }],
            ["a logged-out user", undefined],
        ])("does not let %s change the samples", (_, user) => {
            renderParadigm({ InflectionIdentifier: 95355 }, { user }, withParadigm());

            expect(screen.queryByRole("button", { name: /შენახვა/ })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: /გასუფთავება/ })).not.toBeInTheDocument();
            expect(wordByText("სჯული")).toHaveTextContent("(ნიმუში 1)");
        });
    });
});
