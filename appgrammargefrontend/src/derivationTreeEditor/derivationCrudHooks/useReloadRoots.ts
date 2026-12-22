//useReloadRoots.ts

import { useCallback } from "react";
import { useAppDispatch } from "../../appcarcass/redux/hooks";
import { setRootById } from "../../redux/slices/rootsSlice";
import type { RootFullModel } from "../../redux/types/rootsTypes";

export type RootsRepo = { [key: number]: RootFullModel };

type GetRootsOfRecord = (recordId: number) => Promise<{ data?: RootFullModel[] }>;

export type fnReloadRoots = (getRoots: GetRootsOfRecord, recordId: number) => Promise<RootsRepo>;

//ცვლილების შემდეგ ჩანაწერის ძირები სერვერიდან თავიდან იკითხება: ხემ ახალი მონაცემები უნდა აჩვენოს და მისამართიც მათით
//დგინდება, რადგან ჩანაწერი შეიძლება სხვა ძირის ფუძეზე გადავიდა. წაშლილ ჩანაწერს ძირები აღარ აქვს
export function useReloadRoots(): [fnReloadRoots] {
    const dispatch = useAppDispatch();

    const reloadRoots = useCallback(
        async (getRoots: GetRootsOfRecord, recordId: number) => {
            const { data } = await getRoots(recordId);
            const rootsRepo: RootsRepo = {};
            (data ?? []).forEach((root) => {
                rootsRepo[root.root.rootId] = root;
                dispatch(setRootById({ rootId: root.root.rootId, data: root }));
            });
            return rootsRepo;
        },
        [dispatch]
    );

    return [reloadRoots];
}
