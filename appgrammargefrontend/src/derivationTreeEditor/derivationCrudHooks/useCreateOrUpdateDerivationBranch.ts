//useCreateOrUpdateDerivationBranch.ts

import { useCallback } from "react";

import {
    useCreateDerivationBranchMutation,
    useUpdateDerivationBranchMutation,
} from "../../redux/api/derivationCrudApi";
import type { DerivationBranchData } from "../TypesAndSchemas/DerivationBranchDataTypeAndSchema";
import { useOpenDerivationBranch } from "./useOpenDerivationBranch";

export type fnCreateOrUpdateDerivationBranch = (
    rootId: number | undefined,
    DerivationBranch: DerivationBranchData,
    //იძახება მხოლოდ წარმატებული შენახვის შემდეგ, სანამ ძირები თავიდან ჩაიტვირთება
    onSaved: () => void
) => void;

export function useCreateOrUpdateDerivationBranch(): [
    fnCreateOrUpdateDerivationBranch,
    boolean
] {
    const [createDerivationBranch, { isLoading: creatingDerivationBranch }] =
        useCreateDerivationBranchMutation();
    const [updateDerivationBranch, { isLoading: updatingDerivationBranch }] =
        useUpdateDerivationBranchMutation();
    const [openDerivationBranch] = useOpenDerivationBranch();

    const createOrUpdateDerivationBranch = useCallback(
        async (
            rootId: number | undefined,
            DerivationBranch: DerivationBranchData,
            onSaved: () => void
        ) => {
            //ახალ ჩანაწერს იდენტიფიკატორი ჯერ არ აქვს. მისამართი ამისთვის არ გამოდგება: მოსაგვარებელი საკითხებიდან
            //ჩანაწერი მხოლოდ თავისი იდენტიფიკატორით იხსნება, ფუძისა და ძირის გარეშე
            let recordId = DerivationBranch.derivationBranch.dbrId;
            if (recordId) {
                const { data: duplicateId, error } = await updateDerivationBranch(
                    DerivationBranch
                );
                //შეცდომას რედაქტორი აჩვენებს, შეყვანილი მონაცემები კი ფორმაში რჩება
                if (error) return;
                //დამოწმების უფლების გარეშე ცვლილება ჩანაწერის დუბლიკატში ინახება
                recordId = duplicateId || recordId;
            } else {
                const { data, error } = await createDerivationBranch(DerivationBranch);
                if (error) return;
                recordId = data.derivationBranch.dbrId;
            }

            onSaved();

            await openDerivationBranch(recordId, rootId);
        },
        [createDerivationBranch, updateDerivationBranch, openDerivationBranch]
    );

    return [
        createOrUpdateDerivationBranch,
        creatingDerivationBranch || updatingDerivationBranch,
    ];
}
