export type ElementType =
  | "rectangle"
  | "ellipse"
  | "diamond"
  | "line"
  | "arrow"
  | "freedraw"
  | "text";

export type Tool =
  | ElementType
  | "select"
  | "pan"
  | "eraser";

export interface Point {
  x: number;
  y: number;
}

export interface InkoElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  points?: Point[];
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  roughness: number;
  opacity: number;
  text?: string;
  fontSize: number;
  fontFamily: string;
  rotation: number;
  isDeleted: boolean;
  orderIndex: number;
  groupId?: string;
  version: number;
}

export interface PresenceUser {
  id: string;
  name: string;
  color: string;
}

export interface CursorPosition {
  socketId: string;
  x: number;
  y: number;
  user: PresenceUser;
}

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface AppState {
  tool: Tool;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  roughness: number;
  opacity: number;
  fontSize: number;
  fontFamily: string;
}

export const DEFAULT_STATE: AppState = {
  tool: "select",
  strokeColor: "#1e1e1e",
  fillColor: "transparent",
  strokeWidth: 2,
  roughness: 1,
  opacity: 1,
  fontSize: 20,
  fontFamily: "hand",
};

export const CURSOR_COLORS = [
  "#e76f51",
  "#f4a261",
  "#2a9d8f",
  "#264653",
  "#e9c46a",
  "#d45d3c",
  "#3d8b80",
  "#6741d9",
  "#1971c2",
  "#e64980",
];
