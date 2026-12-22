//useOpenDerivationBranch.ts

import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAppSelector } from "../../appcarcass/redux/hooks";
import { useLazyGetRootByDerivBranchIdQuery } from "../../redux/api/rootsApi";
import {
    funAfterSaveBranch,
    funPredRoots,
    getBranchByIdFromStore,
} from "./derivationCommonFunctionsModule";
import { useReloadRoots } from "./useReloadRoots";

type fnOpenDerivationBranch = (
    dbrId: number,
    rootId: number | undefined
) => void;

//ხეში ხსნის შეცვლილ დერივაციას, ან წაშლილის შემდეგ მის ფუძეს
export function useOpenDerivationBranch(): [
    fnOpenDerivationBranch,
    fnOpenDerivationBranch
] {
    const { rootsRepo } = useAppSelector((state) => state.rootsState);
    const navigate = useNavigate();
    const [getRootByDerivBranchId] = useLazyGetRootByDerivBranchIdQuery();
    const [reloadRoots] = useReloadRoots();

    const openParent = useCallback<fnOpenDerivationBranch>(
        (dbrId, rootId) => {
            const parentIds =
                getBranchByIdFromStore(
                    rootsRepo,
                    dbrId
                )?.derivationPredecessors.map((dp) => dp.parentBranchId) ?? [];
            //რთულ დერივაციას რამდენიმე ფუძე აქვს: უპირატესობა იმას, რომელიც გახსნილ ძირშია
            const parentId =
                parentIds.find(
                    (id) =>
                        !!rootId &&
                        funPredRoots(
                            getBranchByIdFromStore(rootsRepo, id),
                            rootsRepo
                        ).includes(rootId)
                ) ?? parentIds[0];
            funAfterSaveBranch(parentId, rootId, rootsRepo, null, navigate);
        },
        [rootsRepo, navigate]
    );

    const openDerivationBranch = useCallback(
        async (dbrId: number, rootId: number | undefined) => {
            const newRoots = await reloadRoots(getRootByDerivBranchId, dbrId);
            if (getBranchByIdFromStore(newRoots, dbrId))
                funAfterSaveBranch(dbrId, rootId, newRoots, null, navigate);
            else openParent(dbrId, rootId);
        },
        [getRootByDerivBranchId, reloadRoots, openParent, navigate]
    );

    return [openDerivationBranch, openParent];
}
