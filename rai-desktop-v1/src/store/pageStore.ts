import { createStore, action, Action } from "easy-peasy";

export interface StoreModel {
  path: string;
  addPath: Action<StoreModel, string>;
  fileDetails: {
    id: string;
    name: string;
    system: string;
    asset: string;
  };
  addFileDetails: Action<
    StoreSystemAsset,
    { name: string; system: string; asset: string }
  >;
}

export const store = createStore<StoreModel>({
  path: "",
  addPath: action((state, payload) => {
    state.path = payload;
  }),
  fileDetails: {
    id: "",
    name: "",
    system: "",
    asset: "",
  },
  addFileDetails: action((state, payload) => {
    state.fileDetails = payload;
  }),
});
export interface StoreSystemAsset {
  fileDetails: {
    system: string;
    asset: string;
  };
  addFileDetails: Action<
    StoreSystemAsset,
    { name: string; system: string; asset: string }
  >;
}
