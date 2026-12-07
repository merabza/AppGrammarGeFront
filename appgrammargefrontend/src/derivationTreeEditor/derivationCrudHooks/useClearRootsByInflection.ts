//useClearRootsByInflection.ts

import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../../appcarcass/redux/hooks";
import { removeRootsFromRepo } from "../../redux/slices/rootsSlice";
import {
    funInflectionPredRoots,
    getInflectionByIdFromStore,
} from "./derivationCommonFunctionsModule";

export type fnClearRootsByInflection = (infId: number) => void;

export function useClearRootsByInflection(): [fnClearRootsByInflection] {
    const dispatch = useAppDispatch();

    const { rootsRepo } = useAppSelector((state) => state.rootsState);

    const clearRootsByInflection = useCallback(
        (infId: number) => {
            const inflection = getInflectionByIdFromStore(rootsRepo, infId);
            const predRootIds = funInflectionPredRoots(inflection, rootsRepo);
            dispatch(removeRootsFromRepo(predRootIds));
        },
        [dispatch, rootsRepo]
    );

    return [clearRootsByInflection];
}
