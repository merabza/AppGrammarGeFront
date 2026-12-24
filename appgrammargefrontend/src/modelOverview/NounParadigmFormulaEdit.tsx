//NounParadigmFormulaEdit.tsx

import { useEffect, useCallback, useMemo, useRef, type FC } from "react";
import { Form, Row, Col } from "react-bootstrap";
import { getFormulaVisual2 } from "./FormulasModule";
import { useAppDispatch, useAppSelector } from "../appcarcass/redux/hooks";
import type {
  GrammarCase,
  InflectionBlock,
  InflectionType,
  Morpheme,
  MorphemeRangeByInflectionBlock,
  NounNumber,
  NounParadigm,
} from "../masterData/mdTypes";
import { useCheckLoadMdTables } from "../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables";
import { useForman } from "../appcarcass/hooks/useForman";
import { useClearTablesFromRepo } from "../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo";
import { clearNounParadigmFormulas } from "../redux/slices/modelDataSlice";
import {
  type NounParadigmFormulaFormData,
  NounParadigmFormulaFormDataSchema,
} from "./NounParadigmFormulaData";
import {
  createFormulaFormData,
  getInflectionBlockRanges,
} from "../derivationTreeEditor/FormulasModule";
import { useNavigate, useParams } from "react-router-dom";
import { NzInt } from "../appcarcass/common/myFunctions";
import {
  useCreateNounParadigmFormulaMutation,
  useDeleteNounParadigmFormulaMutation,
  useLazyGetOneNounParadigmFormulaByIdQuery,
  useUpdateNounParadigmFormulaMutation,
} from "../redux/api/nounParadigmFormulasCrudApi";
import WaitPage from "../appcarcass/common/WaitPage";
import AlertMessages from "../appcarcass/common/AlertMessages";
import {
  EAlertKind,
  clearAllAlerts,
} from "../appcarcass/redux/slices/alertSlice";
import EditorHeader from "../appcarcass/editorParts/EditorHeader";
import type { DataTypeFfModel } from "../appcarcass/redux/types/dataTypesTypes";
import OnePlaintextRow from "../appcarcass/editorParts/OnePlaintextRow";
import OneStrongLabel from "../appcarcass/editorParts/OneStrongLabel";
import OneComboBoxControl from "../appcarcass/editorParts/OneComboBoxControl";
import OneNumberControl from "../appcarcass/editorParts/OneNumberControl";
import OneTextControl from "../appcarcass/editorParts/OneTextControl";
import OneSaveCancelButtons from "../appcarcass/editorParts/OneSaveCancelButtons";
import OneErrorRow from "../appcarcass/editorParts/OneErrorRow";
import { useAlert } from "../appcarcass/hooks/useAlert";
import { ETableName } from "../masterData/tableNames";
import { useMorphemeRanges } from "../masterData/useMorphemeRanges";

const NounParadigmFormulaEdit: FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  //ჩატვირთული ფორმულების პარადიგმები, რომელთა ფორმულებიც შენახვის ან წაშლის შემდეგ უნდა გასუფთავდეს
  const paradigmIdsForClearRef = useRef<number[]>([]);

  //რომელი ჩანაწერიდან მომზადდა ფორმა მიმდინარე იდენტიფიკატორისთვის
  const formDataPreparedFromRef = useRef<NounParadigmFormulaFormData | "new" | null>(
    null
  );
  const [clearTables] = useClearTablesFromRepo();

  const { mdataRepo, mdWorkingOnLoad, mdWorkingOnLoadingTables } =
    useAppSelector((state) => state.masterDataState);

  const morphemeRanges = useMorphemeRanges();
  const morphemesQuery = mdataRepo[ETableName.MorphemesQuery] as Morpheme[];
  const inflectionBlocks = mdataRepo[
    ETableName.InflectionBlocks
  ] as InflectionBlock[];
  const inflectionTypes = mdataRepo[
    ETableName.InflectionTypes
  ] as InflectionType[];
  const nounParadigms = mdataRepo[ETableName.NounParadigms] as NounParadigm[];
  const grammarCases = mdataRepo[ETableName.GrammarCases] as GrammarCase[];
  const nounNumbers = mdataRepo[ETableName.NounNumbers] as NounNumber[];
  const morphemeRangesByInflectionBlocks = mdataRepo[
    ETableName.MorphemeRangesByInflectionBlocks
  ] as MorphemeRangeByInflectionBlock[];

  const dataTypesState = useAppSelector((state) => state.dataTypesState);
  const dataTypes = dataTypesState.dataTypes as Array<DataTypeFfModel>;

  const [
    getOneNounParadigmFormulaById,
    { isFetching: loadingNounParadigmFormula },
  ] = useLazyGetOneNounParadigmFormulaByIdQuery();

  const { nounParadigmFormulaForEdit } = useAppSelector(
    (state) => state.nounParadigmFormulasCrudState
  );

  const [
    createNounParadigmFormula,
    { isLoading: creatingNounParadigmFormula },
  ] = useCreateNounParadigmFormulaMutation();
  const [
    updateNounParadigmFormula,
    { isLoading: updatingNounParadigmFormula },
  ] = useUpdateNounParadigmFormulaMutation();
  const [
    deleteNounParadigmFormula,
    { isLoading: deletingNounParadigmFormula, isError: DeleteFailure },
  ] = useDeleteNounParadigmFormulaMutation();

  //3. ეს არის ის ცხრილები, რომელზეც მოქმედებს ეს კონკრეტული რედაქტორი
  const tableNamesForClear = useMemo(() => [ETableName.NounParadigmRows], []);

  //4. ეს არის ის ცხრილები, რომლებიდანაც ინფორმაცია სჭირდება ამ რედაქტრს
  const tableNamesForLoad = useMemo(
    () => [
      ETableName.MorphemeRanges,
      ETableName.MorphemeRangeNames,
      ETableName.MorphemesQuery,
      ETableName.InflectionBlocks,
      ETableName.InflectionTypes,
      ETableName.MorphemeRangesByInflectionBlocks,
      ETableName.NounParadigms,
      ETableName.GrammarCases,
      ETableName.NounNumbers,
    ],
    []
  );

  const [checkLoadMdTables] = useCheckLoadMdTables();

  useEffect(() => {
    checkLoadMdTables(tableNamesForLoad);
  }, [tableNamesForLoad]);

  //console.log("NounParadigmFormulaEdit yupSchema=", yupSchema);

  //6. ფორმის მენეჯერი
  const [
    frm,
    changeField,
    getError,
    getAllErrors,
    clearToDefaults,
    setFormData,
  ] = useForman<
    typeof NounParadigmFormulaFormDataSchema,
    NounParadigmFormulaFormData
  >(NounParadigmFormulaFormDataSchema);

  function clearUsedTables() {
    clearTables(tableNamesForClear, tableNamesForLoad);
    dispatch(clearNounParadigmFormulas(paradigmIdsForClearRef.current));
  }

  const copyMorphemsToMainData = useCallback(
    (forForm: NounParadigmFormulaFormData, morphemes: number[]) => {
      const newForm = JSON.parse(
        JSON.stringify(forForm)
      ) as NounParadigmFormulaFormData;

      //console.log("NounParadigmFormulaEdit copyMorphemsToMainData forForm=", forForm);
      //console.log("NounParadigmFormulaEdit copyMorphemsToMainData newForm=", newForm);

      newForm.morphemeIds = morphemes
        .map((mrpId) => {
          return mrpId ? morphemesQuery.find((f) => f.mrpId === mrpId) : null;
        })
        .filter((f): f is Morpheme => !!f && !!f.mrpNom)
        .map((m) => m.mrpId);
      //გავუგზავნოთ ახალი ფორმა ფორმის მენეჯერს.
      setFormData(newForm);
    },
    [morphemesQuery]
  );

  const addForClearParadigmId = useCallback((paradigmId: number) => {
    if (paradigmIdsForClearRef.current.includes(paradigmId)) return;
    paradigmIdsForClearRef.current = [
      ...paradigmIdsForClearRef.current,
      paradigmId,
    ];
  }, []);

  //ფლექსიის ბლოკის ფორმირებაში მონაწილე რანგები
  const rangesInGroup = useMemo(
    () =>
      getInflectionBlockRanges(
        "NounRowsBlock",
        inflectionBlocks,
        inflectionTypes,
        morphemeRangesByInflectionBlocks,
        morphemeRanges
      ),
    [
      inflectionBlocks,
      inflectionTypes,
      morphemeRangesByInflectionBlocks,
      morphemeRanges,
    ]
  );

  //რანგები და მათში მორფემები ფორმის მიმდინარე მონაცემებიდან გამოითვლება
  const formulaFormDataType = useMemo(() => {
    if (!frm || !frm.morphemeIds || !rangesInGroup || !morphemesQuery)
      return undefined;
    return createFormulaFormData(
      [],
      [],
      rangesInGroup,
      frm.morphemeIds,
      morphemesQuery,
      false,
      true
    );
  }, [frm, rangesInGroup, morphemesQuery]);
  const ranges = formulaFormDataType?.ranges ?? [];
  const morphemes = formulaFormDataType?.morphemes ?? [];

  const prepareFormDataForEdit = useCallback(
    (newForm: NounParadigmFormulaFormData) => {
      if (!rangesInGroup) return;

      const preparedFormulaFormData = createFormulaFormData(
        [],
        [],
        rangesInGroup,
        newForm.morphemeIds,
        morphemesQuery,
        false,
        true
      );

      //გავუგზავნოთ ახალი ფორმა ფორმის მენეჯერს.
      copyMorphemsToMainData(newForm, preparedFormulaFormData.morphemes);
    },
    [rangesInGroup, morphemesQuery, copyMorphemsToMainData]
  );

  const { formulaId: fromParamsformulaId } = useParams<string>();

  //1. იდენტიფიკატორი მისამართიდან
  const curFormulaIdVal = NzInt(fromParamsformulaId);
  //რომელი იდენტიფიკატორისთვის დაიწყო უკვე ჩატვირთვა (ან ახალი ჩანაწერის მომზადება)
  const loadedIdRef = useRef<number | undefined>(undefined);

  //7. იდენტიფიკატორის ეფექტი
  useEffect(() => {
    //ვამოწმებთ მისამართში შეიცვალა თუ არა იდენტიფიკატორი
    if (loadedIdRef.current !== curFormulaIdVal) {
      //შეცვლილა
      //დავიმახსოვროთ შეცვლილი იდენტიფიკატორი
      // console.log(
      //   "setCurFormulaIdVal(curFormulaIdVal); curFormulaIdVal=",
      //   curFormulaIdVal
      // );
      loadedIdRef.current = curFormulaIdVal;
      formDataPreparedFromRef.current = null;
      paradigmIdsForClearRef.current = [];
      if (curFormulaIdVal) {
        //თუ იდენტიფიკატორი კარგია, ჩავტვირთოთ ბაზიდან ინფორმაცია
        getOneNounParadigmFormulaById(curFormulaIdVal);
        //ადრე ჩატვირთული ჩანაწერი შეიძლება მოძველებული იყოს, ახლის მოსვლისას ფორმა თავიდან შეივსება
      } else {
        //ახალი სარედაქტირებელი ობიექტის შექმნა
        clearToDefaults();
      }
    }

    //თუ საჭირო ინფორმაცია ჯერ ჩატვირთული არ არის, მაშინ გაგრძელებას აზრი არ აქვს
    if (
      mdWorkingOnLoad ||
      Object.values(mdWorkingOnLoadingTables).some((s: boolean) => s) ||
      !morphemesQuery ||
      !nounParadigms
    )
      return;

    //აქ თუ მოვედით, ესეიგი იდენტიფიკატორი იგივეა და კომპონენტის თვისებები შეიცვალა
    //ანუ სავარაუდოდ ჩატვირთვა დამთავრდა
    //თუმცა მაინც უნდა დავრწმუნდეთ
    //ან თუ ახალი ჩანაწერი იქნება, ჩატვირთვას არ ველოდებით
    //ან თუ ჩატვირთვა კი დასრულდა, მაგრამ ჩატვირთული ობიექტი მაინც შევამოწმოთ

    //დავამზადოთ ფორმის ახალი ობიექტი
    if (curFormulaIdVal) {
      //ტუ ინფომრაცია ჯერ ჩატვირთული არ არის, ვჩერდებით
      if (
        loadingNounParadigmFormula ||
        !nounParadigmFormulaForEdit ||
        //ჩატვირთული ჩანაწერი სხვა (წინა) იდენტიფიკატორისაა
        nounParadigmFormulaForEdit.nounParadigmFormula.nprId !== curFormulaIdVal
      )
        return;
      addForClearParadigmId(
        nounParadigmFormulaForEdit.nounParadigmFormula.nounParadigmId
      );
      if (formDataPreparedFromRef.current !== nounParadigmFormulaForEdit) {
        formDataPreparedFromRef.current = nounParadigmFormulaForEdit;
        prepareFormDataForEdit(nounParadigmFormulaForEdit);
      }
    } else {
      if (!formDataPreparedFromRef.current) {
        formDataPreparedFromRef.current = "new";
        //ახალი ჩანაწერი ნაგულისხმევი მნიშვნელობებიდან მზადდება (და არა წინა ჩანაწერის frm-იდან)
        prepareFormDataForEdit(
          NounParadigmFormulaFormDataSchema.getDefault() as unknown as NounParadigmFormulaFormData
        );
      }
    }
  }, [
    morphemesQuery,
    nounParadigms,
    curFormulaIdVal,
    loadingNounParadigmFormula,
    mdWorkingOnLoad,
    mdWorkingOnLoadingTables,
    nounParadigmFormulaForEdit,
  ]);

  const [ApiLoadHaveErrors] = useAlert(EAlertKind.ApiLoad);

  if (ApiLoadHaveErrors)
    return (
      <div>
        <h5>ჩატვირთვის პრობლემა</h5>
        <AlertMessages alertKind={EAlertKind.ApiLoad} />
      </div>
    );

  //8. ჩატვირთვის შემოწმება
  if (
    loadingNounParadigmFormula ||
    mdWorkingOnLoad ||
    Object.values(mdWorkingOnLoadingTables).some((s: boolean) => s)
  )
    //თუ ინფორმაციის ჩატვირთვა ჯერ კიდევ მიმდინარეობა
    return <WaitPage />;

  //აქ ითვლება, რომ თუ პარადიგმის სახელების დარედაქტირების უფლება აქვს მომხმარებელს
  //მაშინ პარადიგმებზეც უნდა ჰქონდეს.
  //ასე იმიტომ გაკეთდა, რომ არ გამხდარიყო საჭირო პარადიგმების მწკრივის ცხრილის დარეგისტრირება DataType-ებში
  //თუ მომავალში ამ ორი უფლების გამიჯვნა გახდა საჭირო, მოგვიწევს DataType-ებში დავარეგისტრიროთ პარადიგმების მწკრივის ცხრილი
  const dataType = dataTypes.find(
    (f) => f.dtTable === ETableName.NounParadigms
  );

  //თუ იდენტიფიკატორი წესიერია და ჩატვირთული ობიექტი ჯერ არ არის, ან საჭირო ცხრილები ჩატვირთული არ არის
  if (
    (curFormulaIdVal && !nounParadigmFormulaForEdit) ||
    !morphemeRanges ||
    !morphemesQuery ||
    !inflectionBlocks ||
    !inflectionTypes ||
    !morphemeRangesByInflectionBlocks ||
    !nounParadigms ||
    !grammarCases ||
    !nounNumbers ||
    !dataType
  ) {
    return (
      <div>
        <h5>ინფორმაციის ჩატვირთვის პრობლემა</h5>
        <AlertMessages alertKind={EAlertKind.ApiLoad} />
      </div>
    );
  }

  //console.log("NounParadigmFormulaEdit frm=", frm);

  //9. შეცდომების შესახებ ინფორმაცია გამოიყენება საბმიტის ფუნქციაში
  const allErrors = getAllErrors();
  const haveErrors = allErrors !== "";

  //10. საბმიტის ფუნქცია
  function handleSubmit(e: React.SyntheticEvent) {
    e.preventDefault();
    dispatch(clearAllAlerts());
    if (haveErrors) return;

    //გადავიტანოთ ფორმის მონაცემები ძირითად მონაცემებში
    //წავშალოთ ფორმის ინფორმაცია, რადგან ის საჭირო არ არის შენახვისას

    const currentForm = JSON.parse(
      JSON.stringify(frm)
    ) as NounParadigmFormulaFormData;

    if (curFormulaIdVal)
      updateNounParadigmFormula({
        nounParadigmFormulaFormData: currentForm,
        navigate,
      });
    else
      createNounParadigmFormula({
        nounParadigmFormulaFormData: currentForm,
        navigate,
      });
    //ახალი ან სხვა პარადიგმაში გადატანილი ფორმულის პარადიგმის ფორმულების სიაც უნდა განახლდეს
    addForClearParadigmId(currentForm.nounParadigmFormula.nounParadigmId);
    clearUsedTables();
  }

  if (!frm) return <div>ფორმის მონაცემები არ არის</div>;

  return (
    <Row>
      <Col md="6">
        <AlertMessages alertKind={EAlertKind.ClientRunTime} />
        <Form onSubmit={handleSubmit}>
          <EditorHeader
            //ახალ ჩანაწერს EditorHeader undefined-ით ცნობს, აქ კი ახალი ჩანაწერის იდენტიფიკატორი 0-ია
            curIdVal={curFormulaIdVal || undefined}
            EditorName="სახელის პარადიგმის ფორმულა"
            EditorNameGenitive="სახელის პარადიგმის ფორმულის"
            EditedObjectName={
              frm &&
              frm.nounParadigmFormula &&
              frm.nounParadigmFormula.nprSample
                ? frm.nounParadigmFormula.nprSample
                : ""
            }
            workingOnDelete={deletingNounParadigmFormula}
            DeleteFailure={DeleteFailure}
            onDelete={() => {
              // console.log("onDelete curFormulaIdVal=", curFormulaIdVal);
              if (curFormulaIdVal)
                deleteNounParadigmFormula({
                  nprId: curFormulaIdVal,
                  //ფორმაში პარადიგმა შეიძლება შეცვლილი იყოს, საჭიროა შენახული
                  paradigmId:
                    nounParadigmFormulaForEdit!.nounParadigmFormula
                      .nounParadigmId,
                  navigate,
                });
              clearUsedTables();
            }}
            allowDelete={dataType.delete}
          />
          <OnePlaintextRow
            controlId="result"
            label="შედეგი"
            text={getFormulaVisual2(frm.morphemeIds, ranges, morphemesQuery)}
          />
          <OneStrongLabel
            controlId="mainParametersLabel"
            label="მთავარი პარამეტრები"
          />
          <OneComboBoxControl
            controlId="nounParadigmFormula.nounParadigmId"
            label="პარადიგმა"
            value={frm.nounParadigmFormula.nounParadigmId}
            dataMember={nounParadigms}
            valueMember="npnId"
            displayMember="npnName"
            getError={getError}
            onChangeValue={changeField}
            firstItem={{ id: 0, name: "აირჩიეთ პარადიგმა" }}
          />
          <OneNumberControl
            controlId="nounParadigmFormula.nprOrderInParadigm"
            label="რიგითი ნომერი"
            value={frm.nounParadigmFormula.nprOrderInParadigm + 1}
            getError={getError}
            onChangeValue={(id, value) => {
              changeField(id, Number(value) - 1);
            }}
          />
          <OneComboBoxControl
            controlId="nounParadigmFormula.grammarCaseId"
            label="ბრუნვა"
            value={frm.nounParadigmFormula.grammarCaseId}
            dataMember={grammarCases}
            valueMember="grcId"
            displayMember="grcName"
            getError={getError}
            onChangeValue={changeField}
            firstItem={{ id: 0, name: "აირჩიეთ ბრუნვა" }}
          />
          <OneComboBoxControl
            controlId="nounParadigmFormula.nounNumberId"
            label="რიცხვი"
            value={frm.nounParadigmFormula.nounNumberId}
            dataMember={nounNumbers}
            valueMember="nnnId"
            displayMember="nnnName"
            getError={getError}
            onChangeValue={changeField}
            firstItem={{ id: 0, name: "აირჩიეთ რიცხვი" }}
          />
          <OneTextControl
            controlId="nounParadigmFormula.nprSample"
            label="ნიმუში"
            value={frm.nounParadigmFormula.nprSample}
            getError={getError}
            onChangeValue={changeField}
          />
          <OneStrongLabel
            controlId="morphemes"
            label="მორფემები რანგების მიხედვით"
          />
          {ranges.map((range, index) => {
            return (
              <OneComboBoxControl
                key={index}
                controlId={`frm.formData.morphemes[${index}]`}
                label={`${range.mrPosition + 1}. ${range.mrName}`}
                value={morphemes[index]}
                dataMember={morphemesQuery.filter(
                  (mph) =>
                    mph.morphemeRangeId === range.mrId &&
                    mph.mrpNom >= range.minNom &&
                    mph.mrpNom <= range.maxNom
                )}
                valueMember="mrpId"
                displayMember="mrpName"
                sortByDisplayMember={false}
                getError={getError}
                onChangeValue={(_, value) => {
                  const newMorphemes = [...morphemes];
                  newMorphemes[index] = value;
                  copyMorphemsToMainData(frm, newMorphemes);
                }}
              />
            );
          })}
          <OneSaveCancelButtons
            curIdVal={curFormulaIdVal}
            haveErrors={haveErrors}
            savingNow={
              creatingNounParadigmFormula || updatingNounParadigmFormula
            }
            onCloseClick={() => {
              dispatch(clearAllAlerts());
              if (frm.nounParadigmFormula.nounParadigmId === 0) navigate(-1);
              else
                navigate(
                  `/nounParadigmFormulas/${frm.nounParadigmFormula.nounParadigmId}/${curFormulaIdVal}`
                );
            }}
            allowEdit={dataType.update}
          />
          <OneErrorRow allErrors={allErrors} />
        </Form>
      </Col>
    </Row>
  );
};

export default NounParadigmFormulaEdit;
