//TextBoxAutoComplete.test.tsx

import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TextBoxAutoComplete, { type ListElement, type listElementComponentProps } from "./TextBoxAutoComplete";

type Props = ComponentProps<typeof TextBoxAutoComplete>;

function Item({ item }: listElementComponentProps) {
    return <span>{`ელემენტი ${item.searchVal} ${item.itemId}`}</span>;
}

const sjulis: ListElement = { itemId: 80, searchVal: "სჯულის" };
const sjuli: ListElement = { itemId: 84, searchVal: "სჯულ" };
const tvit: ListElement = { itemId: 63451, searchVal: "თვით" };

// the drop-down lists the page already has, by the text searched for
const memodict = { სჯ: [sjulis, sjuli, tvit] };

const texts: { [value: number]: string } = { 80: "სჯულის", 84: "სჯულ" };

const callbacks = {
    onTextChange: vi.fn(),
    loadDropDown: vi.fn(),
    onSelectedElement: vi.fn(),
    getTextByValue: vi.fn((value: number) => texts[value] ?? ""),
};

function props(changes: Partial<Props> = {}): Props {
    return {
        listElementComponent: Item,
        placeholder: "ფუძე",
        formControlClassName: "base-box",
        memodict,
        ...callbacks,
        ...changes,
    };
}

function renderBox(changes: Partial<Props> = {}) {
    const result = render(<TextBoxAutoComplete {...props(changes)} />);
    return { rerender: (newChanges: Partial<Props>) => result.rerender(<TextBoxAutoComplete {...props(newChanges)} />) };
}

const box = () => screen.getByPlaceholderText("ფუძე");
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
const items = () => screen.queryAllByText(/^ელემენტი /).map((item) => item.textContent);
const activeItems = () => Array.from(document.querySelectorAll(".autocomplete-active")).map((item) => item.textContent);

describe("TextBoxAutoComplete", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("the value", () => {
        it("shows an empty box without a value", () => {
            renderBox();

            expect(box()).toHaveValue("");
            expect(box()).toHaveClass("base-box");
            expect(box()).toHaveAttribute("autocomplete", "off");
            expect(callbacks.getTextByValue).not.toHaveBeenCalled();
        });

        it("shows the text of the given value", () => {
            renderBox({ value: 80 });

            expect(box()).toHaveValue("სჯულის");
            expect(callbacks.getTextByValue).toHaveBeenCalledWith(80);
        });

        it("does not look up the text of value 0", () => {
            renderBox({ value: 0 });

            expect(box()).toHaveValue("");
            expect(callbacks.getTextByValue).not.toHaveBeenCalled();
        });

        it("shows the text of a new value when the value changes", () => {
            const { rerender } = renderBox({ value: 80 });

            rerender({ value: 84 });

            expect(box()).toHaveValue("სჯულ");
            expect(callbacks.getTextByValue).toHaveBeenLastCalledWith(84);
        });

        it("shows the text of a value that arrives later", () => {
            const { rerender } = renderBox();

            rerender({ value: 84 });

            expect(box()).toHaveValue("სჯულ");
        });

        it("keeps the typed text while the value stays the same", () => {
            const { rerender } = renderBox({ value: 80 });
            type("სჯ");

            rerender({ value: 80 });

            expect(box()).toHaveValue("სჯ");
            expect(callbacks.getTextByValue).toHaveBeenCalledTimes(1);
        });

        it("leaves the box empty when it cannot look up the text of the value", () => {
            renderBox({ value: 80, getTextByValue: undefined });

            expect(box()).toHaveValue("");
        });
    });

    describe("typing", () => {
        it("reports the typed text", () => {
            renderBox();

            type("სჯ");

            expect(box()).toHaveValue("სჯ");
            expect(callbacks.onTextChange).toHaveBeenCalledWith("სჯ");
        });

        it("loads the drop-down of a new text after a pause", () => {
            vi.useFakeTimers();
            renderBox();

            type("ქა");
            act(() => vi.advanceTimersByTime(499));
            expect(callbacks.loadDropDown).not.toHaveBeenCalled();

            act(() => vi.advanceTimersByTime(1));
            expect(callbacks.loadDropDown).toHaveBeenCalledTimes(1);
            expect(callbacks.loadDropDown).toHaveBeenCalledWith("ქა");

            act(() => vi.advanceTimersByTime(2000));
            expect(callbacks.loadDropDown).toHaveBeenCalledTimes(1);
        });

        it("loads the drop-down of the last text typed before the pause", () => {
            vi.useFakeTimers();
            renderBox();

            type("ქ");
            type("ქა");
            act(() => vi.advanceTimersByTime(500));

            expect(callbacks.loadDropDown).toHaveBeenCalledTimes(1);
            expect(callbacks.loadDropDown).toHaveBeenCalledWith("ქა");
        });

        it("does not load the drop-down of a text it already has", () => {
            vi.useFakeTimers();
            renderBox();

            type("სჯ");
            act(() => vi.advanceTimersByTime(1000));

            expect(callbacks.loadDropDown).not.toHaveBeenCalled();
        });

        it("does not load anything for an empty box", () => {
            vi.useFakeTimers();
            renderBox({ value: 80 });

            type("");
            act(() => vi.advanceTimersByTime(1000));

            expect(callbacks.loadDropDown).not.toHaveBeenCalled();
            expect(callbacks.onTextChange).toHaveBeenCalledWith("");
        });
    });

    describe("the drop-down", () => {
        it("lists the elements of the typed text", () => {
            renderBox();
            expect(items()).toEqual([]);

            type("სჯ");

            expect(items()).toEqual(["ელემენტი სჯულის 80", "ელემენტი სჯულ 84", "ელემენტი თვით 63451"]);
        });

        it("lists nothing for a text it has no list for", () => {
            renderBox();

            type("ქა");

            expect(items()).toEqual([]);
        });

        it("does not open by itself for the text of the value", () => {
            renderBox({ value: 80, memodict: { სჯულის: [sjulis] } });

            expect(items()).toEqual([]);
        });

        it("chooses a clicked element and closes", () => {
            renderBox();
            type("სჯ");

            fireEvent.click(screen.getByText("ელემენტი სჯულ 84"));

            expect(callbacks.onSelectedElement).toHaveBeenCalledWith(sjuli);
            expect(items()).toEqual([]);
        });

        it("closes on a click outside of it", () => {
            render(
                <div>
                    <TextBoxAutoComplete {...props()} />
                    <p>გარეთ</p>
                </div>
            );
            type("სჯ");

            fireEvent.mouseDown(screen.getByText("გარეთ"));

            expect(items()).toEqual([]);
            expect(callbacks.onSelectedElement).not.toHaveBeenCalled();
        });

        it("stays open on a click inside of it", () => {
            renderBox();
            type("სჯ");

            fireEvent.mouseDown(screen.getByText("ელემენტი სჯულ 84"));

            expect(items()).toHaveLength(3);
        });

        it("moves the highlight with the arrow keys around the list", () => {
            renderBox();
            type("სჯ");

            fireEvent.keyUp(box(), { key: "ArrowDown" });
            expect(activeItems()).toEqual(["ელემენტი სჯულის 80"]);

            fireEvent.keyUp(box(), { key: "ArrowDown" });
            fireEvent.keyUp(box(), { key: "ArrowDown" });
            expect(activeItems()).toEqual(["ელემენტი თვით 63451"]);

            fireEvent.keyUp(box(), { key: "ArrowDown" });
            expect(activeItems()).toEqual(["ელემენტი სჯულის 80"]);

            fireEvent.keyUp(box(), { key: "ArrowUp" });
            expect(activeItems()).toEqual(["ელემენტი თვით 63451"]);

            fireEvent.keyUp(box(), { key: "ArrowUp" });
            expect(activeItems()).toEqual(["ელემენტი სჯულ 84"]);
        });

        it("chooses the highlighted element on Enter and closes", () => {
            renderBox();
            type("სჯ");
            fireEvent.keyUp(box(), { key: "ArrowDown" });
            fireEvent.keyUp(box(), { key: "ArrowDown" });

            fireEvent.keyUp(box(), { key: "Enter" });

            expect(callbacks.onSelectedElement).toHaveBeenCalledWith(sjuli);
            expect(items()).toEqual([]);
        });

        it("chooses nothing on Enter before an element is highlighted", () => {
            renderBox();
            type("სჯ");

            fireEvent.keyUp(box(), { key: "Enter" });

            expect(callbacks.onSelectedElement).not.toHaveBeenCalled();
            expect(items()).toHaveLength(3);
        });

        it("ignores the keys while there is no list for the text", () => {
            renderBox();
            type("ქა");

            fireEvent.keyUp(box(), { key: "ArrowDown" });
            fireEvent.keyUp(box(), { key: "Enter" });

            expect(activeItems()).toEqual([]);
            expect(callbacks.onSelectedElement).not.toHaveBeenCalled();
        });
    });
});
