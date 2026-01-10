/**
 * UI Schema Types - Defines the structure for AI-generated UI components
 * These types map directly to Figma node properties for seamless conversion
 */

// Color representation
export interface RGBColor {
  r: number; // 0-1
  g: number; // 0-1
  b: number; // 0-1
}

export interface RGBAColor extends RGBColor {
  a: number; // 0-1
}

// Fill types
export interface SolidFill {
  type: "SOLID";
  color: RGBColor;
  opacity?: number;
}

export interface GradientStop {
  position: number;
  color: RGBAColor;
}

export interface GradientFill {
  type:
  | "GRADIENT_LINEAR"
  | "GRADIENT_RADIAL"
  | "GRADIENT_ANGULAR"
  | "GRADIENT_DIAMOND";
  gradientStops: GradientStop[];
  gradientTransform?: number[][];
}

export type Fill = SolidFill | GradientFill;

// Stroke types
export interface Stroke {
  type: "SOLID";
  color: RGBColor;
  opacity?: number;
}

// Effect types
export interface DropShadowEffect {
  type: "DROP_SHADOW";
  color: RGBAColor;
  offset: { x: number; y: number };
  radius: number;
  spread?: number;
  visible: boolean;
}

export interface InnerShadowEffect {
  type: "INNER_SHADOW";
  color: RGBAColor;
  offset: { x: number; y: number };
  radius: number;
  spread?: number;
  visible: boolean;
}

export interface BlurEffect {
  type: "LAYER_BLUR" | "BACKGROUND_BLUR";
  radius: number;
  visible: boolean;
}

export type Effect = DropShadowEffect | InnerShadowEffect | BlurEffect;

// Layout modes
export type LayoutMode = "NONE" | "HORIZONTAL" | "VERTICAL";
export type AxisAlign = "MIN" | "CENTER" | "MAX" | "SPACE_BETWEEN";
export type CounterAxisAlign = "MIN" | "CENTER" | "MAX" | "BASELINE";
export type SizingMode = "FIXED" | "HUG" | "FILL";

// Text properties
export interface TextStyle {
  fontFamily: string;
  fontWeight: "Regular" | "Medium" | "SemiBold" | "Bold" | "Light" | "Thin";
  fontSize: number;
  lineHeight?: number | "AUTO";
  letterSpacing?: number;
  textAlign?: "LEFT" | "CENTER" | "RIGHT" | "JUSTIFIED";
  textDecoration?: "NONE" | "UNDERLINE" | "STRIKETHROUGH";
}

// Base node properties
export interface BaseNodeSchema {
  id?: string;
  name: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  opacity?: number;
  visible?: boolean;
  locked?: boolean;
  rotation?: number;
}

// Frame node (container with auto-layout)
export interface FrameNodeSchema extends BaseNodeSchema {
  type: "FRAME";
  fills?: Fill[];
  strokes?: Stroke[];
  strokeWeight?: number;
  cornerRadius?: number;
  topLeftRadius?: number;
  topRightRadius?: number;
  bottomLeftRadius?: number;
  bottomRightRadius?: number;
  effects?: Effect[];
  clipsContent?: boolean;

  // Auto-layout properties
  layoutMode?: LayoutMode;
  primaryAxisSizingMode?: SizingMode;
  counterAxisSizingMode?: SizingMode;
  primaryAxisAlignItems?: AxisAlign;
  counterAxisAlignItems?: CounterAxisAlign;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  itemSpacing?: number;

  // Children
  children?: UINodeSchema[];
}

// Rectangle node
export interface RectangleNodeSchema extends BaseNodeSchema {
  type: "RECTANGLE";
  fills?: Fill[];
  strokes?: Stroke[];
  strokeWeight?: number;
  cornerRadius?: number;
  topLeftRadius?: number;
  topRightRadius?: number;
  bottomLeftRadius?: number;
  bottomRightRadius?: number;
  effects?: Effect[];
}

// Ellipse node
export interface EllipseNodeSchema extends BaseNodeSchema {
  type: "ELLIPSE";
  fills?: Fill[];
  strokes?: Stroke[];
  strokeWeight?: number;
  effects?: Effect[];
}

// Text node
export interface TextNodeSchema extends BaseNodeSchema {
  type: "TEXT";
  characters: string;
  textStyle: TextStyle;
  fills?: Fill[];
}

// Line node
export interface LineNodeSchema extends BaseNodeSchema {
  type: "LINE";
  strokes?: Stroke[];
  strokeWeight?: number;
}

// Vector node (for icons/shapes)
export interface VectorNodeSchema extends BaseNodeSchema {
  type: "VECTOR";
  fills?: Fill[];
  strokes?: Stroke[];
  strokeWeight?: number;
}

// Component node (reusable)
export interface ComponentNodeSchema extends BaseNodeSchema {
  type: "COMPONENT";
  fills?: Fill[];
  strokes?: Stroke[];
  strokeWeight?: number;
  cornerRadius?: number;
  effects?: Effect[];
  layoutMode?: LayoutMode;
  primaryAxisSizingMode?: SizingMode;
  counterAxisSizingMode?: SizingMode;
  primaryAxisAlignItems?: AxisAlign;
  counterAxisAlignItems?: CounterAxisAlign;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  itemSpacing?: number;
  children?: UINodeSchema[];
}

// Union of all node types
export type UINodeSchema =
  | FrameNodeSchema
  | RectangleNodeSchema
  | EllipseNodeSchema
  | TextNodeSchema
  | LineNodeSchema
  | VectorNodeSchema
  | ComponentNodeSchema;

// Root schema for generated UIs
export interface GeneratedUISchema {
  name: string;
  description?: string;
  rootNode: UINodeSchema;
  designTokens?: DesignTokens;
}

// Design tokens for consistent styling
export interface DesignTokens {
  colors?: {
    primary?: string;
    secondary?: string;
    background?: string;
    surface?: string;
    text?: string;
    textSecondary?: string;
    border?: string;
    error?: string;
    success?: string;
    warning?: string;
  };
  spacing?: {
    xs?: number;
    sm?: number;
    md?: number;
    lg?: number;
    xl?: number;
  };
  borderRadius?: {
    sm?: number;
    md?: number;
    lg?: number;
    full?: number;
  };
  typography?: {
    heading?: TextStyle;
    body?: TextStyle;
    caption?: TextStyle;
    button?: TextStyle;
  };
}

// Template categories
export type TemplateCategory =
  | "forms"
  | "cards"
  | "navigation"
  | "modals"
  | "lists"
  | "dashboards"
  | "landing"
  | "mobile"
  | "components";

// Prompt template
export interface PromptTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  prompt: string;
  thumbnail?: string;
}

// Generation request
export interface GenerationRequest {
  prompt: string;
  model: GeminiModel;
  style?: "minimal" | "modern" | "playful" | "corporate" | "dark";
  platform?: "web" | "mobile" | "tablet" | "responsive";
  colorScheme?: "light" | "dark" | "auto";
  designSystem?: string;
}

// Gemini model options
export type GeminiModel =
  | "gemini-2.0-flash"
  | "gemini-1.5-pro"
  | "gemini-1.5-flash"
  | string;

// Generation history item
export interface HistoryItem {
  id: string;
  timestamp: number;
  prompt: string;
  model: GeminiModel;
  schema?: GeneratedUISchema;
  error?: string;
}

// Plugin messages
export interface PluginMessage {
  type:
  | "create-ui"
  | "update-ui"
  | "update-selection"
  | "get-selection"
  | "export-code"
  | "apply-design-tokens"
  | "resize-ui"
  | "minimize-ui"
  | "restore-ui"
  | "notify"
  | "selection-changed"
  | "save-api-key"
  | "load-api-key"
  | "api-key-loaded"
  | "clear-history"
  | "analyze-selection"
  | "selection-analyzed"
  | "node-created"
  | "node-updated"
  | "node-deleted"
  | "build-progress"
  | "get-last-node"
  | "last-node-info"
  | "delete-node"
  | "duplicate-node"
  | "fix-selection-layout"
  | "layout-analysis-complete"
  | "selection-context-update";
  data?: unknown;
}
