//InflectionDataTypeAndSchema.test.ts

import { describe, expect, it } from "vitest";
import type { ValidationError } from "yup";
import { inflectionDataSchema } from "./InflectionDataTypeAndSchema";

const validNoun = {
    inflection: {
        infId: 0,
        inflectionTypeId: 1,
        classifierId: 0,
        infName: "",
        lemma: "",
        infSamples: "",
        infHomonymIndex: 0,
        recordStatusId: 0,
        infNote: null as string | null,
        creator: "",
    },
    personVariabilityTypeIds: [] as number[],
    freeMorphemeIds: [] as number[],
    inflectionPredecessors: [{ baseNom: 0, parentBranchId: 84, phoneticsTypeId: null, phoneticsChangeId: null }],
    verb: null as object | null,
    noun: { nounParadigmId: 22, nounPartOfSpeechId: 2 } as object | null,
};
const verb = { verbTypeId: 1, verbParadigmId: 2, verbPluralityTypeId: 3, verbRowFilterId: 4 };

// path -> messages of everything that the schema does not accept
function errorsOf(data: unknown): Record<string, string[]> {
    try {
        inflectionDataSchema.validateSync(data, { abortEarly: false });
        return {};
    } catch (e) {
        const errors: Record<string, string[]> = {};
        (e as ValidationError).inner.forEach((x) => (errors[x.path ?? ""] ??= []).push(x.message));
        return errors;
    }
}

const withInflection = (changes: object) => ({ ...validNoun, inflection: { ...validNoun.inflection, ...changes } });

describe("inflectionDataSchema", () => {
    it("accepts a noun and a verb with all their choices made", () => {
        expect(errorsOf(validNoun)).toEqual({});
        expect(
            errorsOf({ ...validNoun, noun: null, verb, personVariabilityTypeIds: [51], freeMorphemeIds: [61] })
        ).toEqual({});
    });

    it.each([
        ["inflectionTypeId", 0, "ფლექსიის ტიპი არჩეული უნდა იყოს"],
        ["infHomonymIndex", -1, "ომონიმიის ინდექსი შეიძლება იყოს დადებითი, ან 0"],
        ["recordStatusId", -1, "ჩანაწერის სტატუსი შეიძლება იყოს მხოლოდ 0, 1, 2"],
        ["recordStatusId", 3, "ჩანაწერის სტატუსი შეიძლება იყოს მხოლოდ 0, 1, 2"],
        ["infNote", "ა".repeat(256), "შენიშვნის სიგრძე არ შეიძლება იყოს 255 სიმბოლოზე მეტი"],
        ["inflectionTypeId", null, "ფლექსიის ტიპი არჩეული უნდა იყოს"],
        ["infHomonymIndex", null, "ომონიმიის ინდექსი შევსებული უნდა იყოს"],
        ["recordStatusId", null, "ჩანაწერის სტატუსი შევსებული უნდა იყოს"],
    ])("rejects %s = %s", (field, value, message) => {
        expect(errorsOf(withInflection({ [field]: value }))).toEqual({ [`inflection.${field}`]: [message] });
    });

    it.each([
        ["infHomonymIndex", 5],
        ["recordStatusId", 1],
        ["recordStatusId", 2],
        ["infNote", "ა".repeat(255)],
    ])("accepts %s = %s", (field, value) => {
        expect(errorsOf(withInflection({ [field]: value }))).toEqual({});
    });

    it.each([
        ["nounParadigmId", "სახელის პარადიგმა არჩეული უნდა იყოს"],
        ["nounPartOfSpeechId", "მეტყველების ნაწილი არჩეული უნდა იყოს"],
    ])("needs %s of a noun", (field, message) => {
        [0, null].forEach((value) =>
            expect(errorsOf({ ...validNoun, noun: { ...validNoun.noun, [field]: value } })).toEqual({
                [`noun.${field}`]: [message],
            })
        );
    });

    it.each([
        ["verbTypeId", "ზმნის ტიპი არჩეული უნდა იყოს"],
        ["verbParadigmId", "ზმნის პარადიგმა არჩეული უნდა იყოს"],
        ["verbPluralityTypeId", "ზმნის მრავლობითობის ტიპი არჩეული უნდა იყოს"],
        ["verbRowFilterId", "ზმნის მწკრივების ფილტრი არჩეული უნდა იყოს"],
    ])("needs %s of a verb", (field, message) => {
        [0, null].forEach((value) =>
            expect(errorsOf({ ...validNoun, noun: null, verb: { ...verb, [field]: value } })).toEqual({
                [`verb.${field}`]: [message],
            })
        );
    });

    it("needs a chosen person variability and a real free morpheme in every added cell", () => {
        const errors = errorsOf({ ...validNoun, personVariabilityTypeIds: [51, 0], freeMorphemeIds: [0] });

        expect(errors["personVariabilityTypeIds[1]"]).toEqual(["გამოყოფილ უჯრაში პირცვალებადობა არჩეული უნდა იყოს"]);
        expect(Object.keys(errors)).toEqual(["personVariabilityTypeIds[1]", "freeMorphemeIds[0]"]);
    });

    it.each([0, null])("needs an ancestor in every base (parentBranchId = %s)", (parentBranchId) => {
        const inflectionPredecessors = [{ ...validNoun.inflectionPredecessors[0], parentBranchId }];

        expect(errorsOf({ ...validNoun, inflectionPredecessors })).toEqual({
            "inflectionPredecessors[0].parentBranchId": ["წინაპარი არჩეული უნდა იყოს"],
        });
    });

    it.each(["phoneticsTypeId", "phoneticsChangeId"])("turns an empty %s into 0 and keeps a chosen one", (field) => {
        const cast = (value: number | null) =>
            inflectionDataSchema.cast({
                ...validNoun,
                inflectionPredecessors: [{ ...validNoun.inflectionPredecessors[0], [field]: value }],
            }).inflectionPredecessors[0];

        expect(cast(null)).toMatchObject({ [field]: 0 });
        expect(cast(7)).toMatchObject({ [field]: 7 });
        expect(
            Object.keys(
                errorsOf({
                    ...validNoun,
                    inflectionPredecessors: [{ ...validNoun.inflectionPredecessors[0], [field]: -1 }],
                })
            )
        ).toEqual([`inflectionPredecessors[0].${field}`]);
    });
});
