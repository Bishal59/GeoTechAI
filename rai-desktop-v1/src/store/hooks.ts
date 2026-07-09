import { createTypedHooks } from "easy-peasy";
import type { StoreModel } from "./pageStore";

const { useStoreActions, useStoreDispatch, useStoreState } =
  createTypedHooks<StoreModel>();

export { useStoreActions, useStoreDispatch, useStoreState };
