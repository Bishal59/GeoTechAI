// src/types/types.ts
export type Mode =
  | "rect"
  | "ink"
  | "text"
  | "pan"
  | "ellipse"
  | "line"
  | "arrow"
  | "callout"
  | "select"
  | "crop";

export type AnnotStyle = {
  stroke_color?: string;
  fill_color?: string;
  stroke_width?: number;
  opacity?: number;
};

type BaseAnnot = {
  id: string;
  page: number;
  layerId: string;
  style?: AnnotStyle;
  text_anchor?: string;
};

export type RectAnnot = BaseAnnot & {
  type: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
};

export type EllipseAnnot = BaseAnnot & {
  type: "ellipse";
  x: number;
  y: number;
  w: number;
  h: number;
};

export type LineAnnot = BaseAnnot & {
  type: "line";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type ArrowAnnot = BaseAnnot & {
  type: "arrow";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  head_size?: number;
};

export type InkAnnot = BaseAnnot & {
  type: "ink";
  path: { x: number; y: number }[];
};

export type TextAnnot = BaseAnnot & {
  type: "text";
  x: number;
  y: number;
  text: string;
  fontSize?: number;
  color?: string;
};

export type CalloutAnnot = BaseAnnot & {
  type: "callout";
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  ax: number;
  ay: number;
  fontSize?: number;
  color?: string;
};

export type Annot =
  | RectAnnot
  | EllipseAnnot
  | LineAnnot
  | ArrowAnnot
  | InkAnnot
  | TextAnnot
  | CalloutAnnot;

export type CropRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type Layer = {
  id: string;
  name: string;
  visible: boolean;
  z: number;
  locked?: boolean;
};

export type PageState = {
  annots: Annot[];
  layers: Layer[];
  undoStack: Annot[][];
  redoStack: Annot[][];
};

export type PagesState = Record<number, PageState>;
