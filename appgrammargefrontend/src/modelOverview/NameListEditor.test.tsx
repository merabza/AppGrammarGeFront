//NameListEditor.test.tsx

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { createFormulaTestStore, dataType } from "../testUtils/formulaTestStore";
import NameListEditor from "./NameListEditor";

type Fields = { nameFieldName: string | null; keyFieldName: string | null };

const records = [
    { id: 1, key: "B", name: "მეორე", sortId: 2 },
    { id: 2, key: "A", name: "პირველი", sortId: 1 },
    { id: 3, key: "C", name: null, sortId: 3 },
];

function renderList(fields: Fields, rights: Parameters<typeof dataType>[1] = {}, recId = 0) {
    const saveReturnPageName = vi.fn();
    const backLigth = vi.fn();
    const store = createFormulaTestStore();
    render(
        <Provider store={store}>
            <MemoryRouter>
                <NameListEditor
                    dataType={{ ...dataType("VerbTypes", rights), ...fields } as ReturnType<typeof dataType>}
                    tableForEdit={records}
                    curscrollTo={{ tabKey: "VerbTypes", recId, recName: undefined }}
                    backLigth={backLigth}
                    saveReturnPageName={saveReturnPageName}
                />
            </MemoryRouter>
        </Provider>
    );
    return { saveReturnPageName, backLigth, store };
}

const items = () => screen.getAllByRole("listitem").map((item) => item.textContent);

describe("NameListEditor", () => {
    it("lists the records in their order, by name, or by key when a record has no name", () => {
        renderList({ nameFieldName: "name", keyFieldName: "key" });

        expect(items()).toEqual(["პირველი", "მეორე", "C"]);
        expect(screen.getByRole("heading").textContent).toContain("VerbTypes (3)");
    });

    it("lists the records of a table that has only keys", () => {
        renderList({ nameFieldName: null, keyFieldName: "key" });

        expect(items()).toEqual(["A", "B", "C"]);
    });

    it("lists the records of a table that has only names", () => {
        renderList({ nameFieldName: "name", keyFieldName: null });

        expect(items()).toEqual(["პირველი", "მეორე", ""]);
    });

    it("reports a problem when the table has neither names nor keys", () => {
        renderList({ nameFieldName: null, keyFieldName: null });

        expect(screen.getByText("ჩატვირთვის პრობლემა")).toBeTruthy();
        expect(screen.queryByRole("list")).toBeNull();
    });

    it("opens a record and remembers the page to return to", async () => {
        const { saveReturnPageName } = renderList({ nameFieldName: "name", keyFieldName: "key" });

        const link = screen.getByRole("link", { name: "მეორე" });
        expect(link.getAttribute("href")).toBe("/mdItemEdit/VerbTypes/1");
        await userEvent.click(link);

        expect(saveReturnPageName).toHaveBeenCalledOnce();
    });

    it("opens a new record and remembers the page to return to", async () => {
        const { saveReturnPageName } = renderList({ nameFieldName: "name", keyFieldName: "key" });

        const link = screen.getByRole("link", { name: "+" });
        expect(link.getAttribute("href")).toBe("/mdItemEdit/VerbTypes");
        await userEvent.click(link);

        expect(saveReturnPageName).toHaveBeenCalledOnce();
    });

    it("shows plain names without the rights to change them", () => {
        renderList({ nameFieldName: "name", keyFieldName: "key" }, { create: false, update: false, delete: false });

        expect(items()).toEqual(["პირველი", "მეორე", "C"]);
        expect(screen.queryByRole("link")).toBeNull();
    });

    it("highlights the record that was edited last", () => {
        const { backLigth } = renderList({ nameFieldName: "name", keyFieldName: "key" }, {}, 1);

        expect(screen.getByRole("link", { name: "მეორე" }).className).toBe("backLigth");
        expect(screen.getByRole("link", { name: "პირველი" }).className).toBe("");
        expect(backLigth).toHaveBeenCalledOnce();
    });
});
