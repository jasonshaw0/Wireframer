/**
 * Figma Node Builder
 * Converts UI Schema JSON into actual Figma nodes
 * With robust type coercion and validation
 */

import type {
  UINodeSchema,
  FrameNodeSchema,
  RectangleNodeSchema,
  EllipseNodeSchema,
  TextNodeSchema,
  LineNodeSchema,
  ComponentNodeSchema,
  GeneratedUISchema,
  Fill,
  Stroke,
  Effect,
  SolidFill,
  GradientFill,
  DropShadowEffect,
  InnerShadowEffect,
  BlurEffect,
} from "../types/ui-schema";

export type ProgressCallback = (
  nodeType: string,
  nodeName: string
) => Promise<void>;

// Font cache to avoid reloading
const loadedFonts = new Set<string>();

// ============================================================================
// Type Coercion Utilities
// ============================================================================

/**
 * Safely convert a value to a number
 */
function toNumber(value: unknown, fallback: number = 0): number {
  if (typeof value === "number" && !isNaN(value)) return value;
  if (typeof value === "string") {
    const parsed = parseFloat(value);
    return isNaN(parsed) ? fallback : parsed;
  }
  return fallback;
}

/**
 * Safely convert to positive number (for dimensions)
 */
function toPositiveNumber(value: unknown, fallback: number = 100): number {
  const num = toNumber(value, fallback);
  return Math.max(1, Math.abs(num)); // Minimum 1 for dimensions
}

/**
 * Clamp a number between min and max
 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Safely convert to color value (0-1 range)
 */
function toColorValue(value: unknown, fallback: number = 0): number {
  const num = toNumber(value, fallback);
  // Handle 0-255 range conversion
  if (num > 1) return clamp(num / 255, 0, 1);
  return clamp(num, 0, 1);
}

/**
 * Sanitize an entire schema recursively
 */
function sanitizeSchema(schema: UINodeSchema): UINodeSchema {
  const sanitized = { ...schema };

  // Sanitize numeric properties
  if ("width" in sanitized) {
    sanitized.width = toPositiveNumber(sanitized.width, 100);
  }
  if ("height" in sanitized) {
    sanitized.height = toPositiveNumber(sanitized.height, 100);
  }
  if ("x" in sanitized) {
    sanitized.x = toNumber(sanitized.x, 0);
  }
  if ("y" in sanitized) {
    sanitized.y = toNumber(sanitized.y, 0);
  }
  if ("opacity" in sanitized) {
    sanitized.opacity = clamp(toNumber(sanitized.opacity, 1), 0, 1);
  }
  if ("rotation" in sanitized) {
    sanitized.rotation = toNumber(sanitized.rotation, 0);
  }

  // Sanitize corner radius
  if ("cornerRadius" in sanitized) {
    sanitized.cornerRadius = toNumber(sanitized.cornerRadius, 0);
  }
  if ("topLeftRadius" in sanitized) {
    sanitized.topLeftRadius = toNumber(sanitized.topLeftRadius, 0);
  }
  if ("topRightRadius" in sanitized) {
    sanitized.topRightRadius = toNumber(sanitized.topRightRadius, 0);
  }
  if ("bottomLeftRadius" in sanitized) {
    sanitized.bottomLeftRadius = toNumber(sanitized.bottomLeftRadius, 0);
  }
  if ("bottomRightRadius" in sanitized) {
    sanitized.bottomRightRadius = toNumber(sanitized.bottomRightRadius, 0);
  }

  // Sanitize stroke weight
  if ("strokeWeight" in sanitized) {
    sanitized.strokeWeight = toNumber(sanitized.strokeWeight, 1);
  }

  // Sanitize padding/spacing
  if ("paddingTop" in sanitized) {
    sanitized.paddingTop = toNumber(sanitized.paddingTop, 0);
  }
  if ("paddingRight" in sanitized) {
    sanitized.paddingRight = toNumber(sanitized.paddingRight, 0);
  }
  if ("paddingBottom" in sanitized) {
    sanitized.paddingBottom = toNumber(sanitized.paddingBottom, 0);
  }
  if ("paddingLeft" in sanitized) {
    sanitized.paddingLeft = toNumber(sanitized.paddingLeft, 0);
  }
  if ("itemSpacing" in sanitized) {
    sanitized.itemSpacing = toNumber(sanitized.itemSpacing, 0);
  }

  // Sanitize fills
  if ("fills" in sanitized && Array.isArray(sanitized.fills)) {
    sanitized.fills = sanitized.fills.map(sanitizeFill);
  }

  // Sanitize strokes
  if ("strokes" in sanitized && Array.isArray(sanitized.strokes)) {
    sanitized.strokes = sanitized.strokes.map(sanitizeStroke);
  }

  // Sanitize effects
  if ("effects" in sanitized && Array.isArray(sanitized.effects)) {
    sanitized.effects = sanitized.effects.map(sanitizeEffect);
  }

  // Sanitize text style
  if ("textStyle" in sanitized && sanitized.textStyle) {
    sanitized.textStyle = sanitizeTextStyle(sanitized.textStyle);
  }

  // Recursively sanitize children
  if ("children" in sanitized && Array.isArray(sanitized.children)) {
    sanitized.children = sanitized.children.map(sanitizeSchema);
  }

  return sanitized;
}

/**
 * Sanitize a fill object
 */
function sanitizeFill(fill: Fill): Fill {
  if (fill.type === "SOLID") {
    const solid = fill as SolidFill;
    return {
      ...solid,
      color: {
        r: toColorValue(solid.color?.r, 0),
        g: toColorValue(solid.color?.g, 0),
        b: toColorValue(solid.color?.b, 0),
      },
      opacity: clamp(toNumber(solid.opacity, 1), 0, 1),
    };
  }
  // Handle gradient fills
  const gradient = fill as GradientFill;
  if (gradient.gradientStops) {
    return {
      ...gradient,
      gradientStops: gradient.gradientStops.map((stop) => ({
        position: clamp(toNumber(stop.position, 0), 0, 1),
        color: {
          r: toColorValue(stop.color?.r, 0),
          g: toColorValue(stop.color?.g, 0),
          b: toColorValue(stop.color?.b, 0),
          a: clamp(toNumber(stop.color?.a, 1), 0, 1),
        },
      })),
    };
  }
  return fill;
}

/**
 * Sanitize a stroke object
 */
function sanitizeStroke(stroke: Stroke): Stroke {
  return {
    ...stroke,
    color: {
      r: toColorValue(stroke.color?.r, 0),
      g: toColorValue(stroke.color?.g, 0),
      b: toColorValue(stroke.color?.b, 0),
    },
    opacity: clamp(toNumber(stroke.opacity, 1), 0, 1),
  };
}

/**
 * Sanitize an effect object
 */
function sanitizeEffect(effect: Effect): Effect {
  const sanitized = { ...effect };

  if ("radius" in sanitized) {
    sanitized.radius = toNumber(sanitized.radius, 0);
  }
  if ("spread" in sanitized) {
    sanitized.spread = toNumber(sanitized.spread, 0);
  }
  if ("offset" in sanitized && sanitized.offset) {
    sanitized.offset = {
      x: toNumber(sanitized.offset.x, 0),
      y: toNumber(sanitized.offset.y, 0),
    };
  }
  if ("color" in sanitized && sanitized.color) {
    sanitized.color = {
      r: toColorValue(sanitized.color.r, 0),
      g: toColorValue(sanitized.color.g, 0),
      b: toColorValue(sanitized.color.b, 0),
      a: clamp(toNumber(sanitized.color.a, 0.25), 0, 1),
    };
  }

  return sanitized;
}

/**
 * Sanitize text style
 */
function sanitizeTextStyle(style: any): any {
  return {
    ...style,
    fontSize: toPositiveNumber(style?.fontSize, 14),
    lineHeight:
      style?.lineHeight === "AUTO"
        ? "AUTO"
        : toNumber(style?.lineHeight, 0) || undefined,
    letterSpacing: toNumber(style?.letterSpacing, 0),
    fontFamily: style?.fontFamily || "Inter",
    fontWeight: style?.fontWeight || "Regular",
  };
}

// ============================================================================
// Main Builder Functions
// ============================================================================

/**
 * Build a complete UI from a schema
 */
export async function buildUIFromSchema(
  schema: GeneratedUISchema,
  onProgress?: ProgressCallback
): Promise<SceneNode> {
  // Sanitize the entire schema first
  const sanitizedRoot = sanitizeSchema(schema.rootNode);

  // Pre-load all required fonts
  await loadAllFonts(sanitizedRoot);

  // Build the node tree
  const rootNode = await buildNode(sanitizedRoot, onProgress);

  if (rootNode) {
    rootNode.name = schema.name || "Generated UI";
  }

  return rootNode;
}

/**
 * Recursively scan schema and load required fonts
 */
async function loadAllFonts(node: UINodeSchema): Promise<void> {
  if (node.type === "TEXT") {
    const textNode = node as TextNodeSchema;
    const fontKey = `${textNode.textStyle.fontFamily}-${textNode.textStyle.fontWeight || "Regular"
      }`;

    if (!loadedFonts.has(fontKey)) {
      try {
        await figma.loadFontAsync({
          family: textNode.textStyle.fontFamily,
          style: textNode.textStyle.fontWeight || "Regular",
        });
        loadedFonts.add(fontKey);
      } catch (e) {
        // Fallback to Inter
        await figma.loadFontAsync({ family: "Inter", style: "Regular" });
        loadedFonts.add("Inter-Regular");
      }
    }
  }

  // Recursively load fonts from children
  if ("children" in node && node.children) {
    for (const child of node.children) {
      await loadAllFonts(child);
    }
  }
}

/**
 * Build a single node from schema
 */
async function buildNode(
  schema: UINodeSchema,
  onProgress?: ProgressCallback
): Promise<SceneNode> {
  // Notify progress
  if (onProgress) {
    await onProgress(schema.type, schema.name);
  }

  switch (schema.type) {
    case "FRAME":
      return buildFrame(schema as FrameNodeSchema, onProgress);
    case "RECTANGLE":
      return buildRectangle(schema as RectangleNodeSchema);
    case "ELLIPSE":
      return buildEllipse(schema as EllipseNodeSchema);
    case "TEXT":
      return await buildText(schema as TextNodeSchema);
    case "LINE":
      return buildLine(schema as LineNodeSchema);
    case "COMPONENT":
      return buildComponent(schema as ComponentNodeSchema);
    default:
      // Default to frame for unknown types (VECTOR, etc.)
      const frameStart = buildFrame(
        schema as unknown as FrameNodeSchema,
        onProgress
      );
      return frameStart;
  }
}

/**
 * Build a Frame node
 */
async function buildFrame(
  schema: FrameNodeSchema,
  onProgress?: ProgressCallback
): Promise<FrameNode> {
  const frame = figma.createFrame();

  // Basic properties
  applyBaseProperties(frame, schema);

  // Size
  if (schema.width && schema.height) {
    frame.resize(schema.width, schema.height);
  }

  // Fills
  if (schema.fills) {
    frame.fills = convertFills(schema.fills);
  }

  // Strokes
  if (schema.strokes) {
    frame.strokes = convertStrokes(schema.strokes);
  }
  if (schema.strokeWeight !== undefined) {
    frame.strokeWeight = schema.strokeWeight;
  }

  // Corner radius
  applyCornerRadius(frame, schema);

  // Effects
  if (schema.effects) {
    frame.effects = convertEffects(schema.effects);
  }

  // Clips content
  if (schema.clipsContent !== undefined) {
    frame.clipsContent = schema.clipsContent;
  }

  // Auto-layout - validate layoutMode before applying
  const validLayoutModes = ["HORIZONTAL", "VERTICAL", "NONE"] as const;
  const layoutMode = validLayoutModes.includes(schema.layoutMode as any)
    ? schema.layoutMode
    : "NONE";

  if (layoutMode && layoutMode !== "NONE") {
    frame.layoutMode = layoutMode as "HORIZONTAL" | "VERTICAL";

    if (schema.primaryAxisSizingMode) {
      frame.primaryAxisSizingMode =
        schema.primaryAxisSizingMode === "HUG" ? "AUTO" : "FIXED";
    }
    if (schema.counterAxisSizingMode) {
      frame.counterAxisSizingMode =
        schema.counterAxisSizingMode === "HUG" ? "AUTO" : "FIXED";
    }

    // Validate alignment values
    const validPrimaryAlign = [
      "MIN",
      "CENTER",
      "MAX",
      "SPACE_BETWEEN",
    ] as const;
    const validCounterAlign = ["MIN", "CENTER", "MAX"] as const;

    if (
      schema.primaryAxisAlignItems &&
      validPrimaryAlign.includes(schema.primaryAxisAlignItems as any)
    ) {
      frame.primaryAxisAlignItems = schema.primaryAxisAlignItems;
    }
    if (
      schema.counterAxisAlignItems &&
      validCounterAlign.includes(schema.counterAxisAlignItems as any)
    ) {
      frame.counterAxisAlignItems = schema.counterAxisAlignItems;
    }
    if (schema.paddingTop !== undefined) frame.paddingTop = schema.paddingTop;
    if (schema.paddingRight !== undefined)
      frame.paddingRight = schema.paddingRight;
    if (schema.paddingBottom !== undefined)
      frame.paddingBottom = schema.paddingBottom;
    if (schema.paddingLeft !== undefined)
      frame.paddingLeft = schema.paddingLeft;
    if (schema.itemSpacing !== undefined)
      frame.itemSpacing = schema.itemSpacing;
  }

  // Build children
  if (schema.children && schema.children.length > 0) {
    for (const childSchema of schema.children) {
      const childNode = await buildNode(childSchema, onProgress);
      frame.appendChild(childNode);
    }
  }

  return frame;
}

/**
 * Build a Rectangle node
 */
function buildRectangle(schema: RectangleNodeSchema): RectangleNode {
  const rect = figma.createRectangle();

  applyBaseProperties(rect, schema);

  if (schema.width && schema.height) {
    rect.resize(schema.width, schema.height);
  }

  if (schema.fills) {
    rect.fills = convertFills(schema.fills);
  }

  if (schema.strokes) {
    rect.strokes = convertStrokes(schema.strokes);
  }
  if (schema.strokeWeight !== undefined) {
    rect.strokeWeight = schema.strokeWeight;
  }

  applyCornerRadius(rect, schema);

  if (schema.effects) {
    rect.effects = convertEffects(schema.effects);
  }

  return rect;
}

/**
 * Build an Ellipse node
 */
function buildEllipse(schema: EllipseNodeSchema): EllipseNode {
  const ellipse = figma.createEllipse();

  applyBaseProperties(ellipse, schema);

  if (schema.width && schema.height) {
    ellipse.resize(schema.width, schema.height);
  }

  if (schema.fills) {
    ellipse.fills = convertFills(schema.fills);
  }

  if (schema.strokes) {
    ellipse.strokes = convertStrokes(schema.strokes);
  }
  if (schema.strokeWeight !== undefined) {
    ellipse.strokeWeight = schema.strokeWeight;
  }

  if (schema.effects) {
    ellipse.effects = convertEffects(schema.effects);
  }

  return ellipse;
}

/**
 * Build a Text node
 */
/**
 * Build a Text node
 */
async function buildText(schema: TextNodeSchema): Promise<TextNode> {
  // Always ensure Inter-Regular is loaded because createText() defaults to it
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });

  const text = figma.createText();

  applyBaseProperties(text, schema);

  // Set characters
  text.characters = schema.characters || "";

  // Apply text style
  if (schema.textStyle) {
    // If the schema uses a different font, load and apply it
    if (schema.textStyle.fontFamily || schema.textStyle.fontWeight) {
      const family = schema.textStyle.fontFamily || "Inter";
      const style = schema.textStyle.fontWeight || "Regular";
      await figma.loadFontAsync({ family, style });
      text.fontName = { family, style };
    }

    if (schema.textStyle.fontSize) {
      text.fontSize = schema.textStyle.fontSize;
    }
    if (schema.textStyle.lineHeight && schema.textStyle.lineHeight !== "AUTO") {
      text.lineHeight = { value: schema.textStyle.lineHeight, unit: "PIXELS" };
    }
    if (schema.textStyle.letterSpacing) {
      text.letterSpacing = {
        value: schema.textStyle.letterSpacing,
        unit: "PIXELS",
      };
    }
    if (schema.textStyle.textAlign) {
      text.textAlignHorizontal = schema.textStyle.textAlign;
    }
    if (schema.textStyle.textDecoration) {
      text.textDecoration = schema.textStyle.textDecoration;
    }
  }

  // Fills (text color)
  if (schema.fills) {
    text.fills = convertFills(schema.fills);
  }

  // Size (for auto-width text, only set after characters)
  if (schema.width) {
    text.resize(schema.width, text.height);
    text.textAutoResize = "HEIGHT";
  }

  return text;
}

/**
 * Build a Line node
 */
function buildLine(schema: LineNodeSchema): LineNode {
  const line = figma.createLine();

  applyBaseProperties(line, schema);

  if (schema.width) {
    line.resize(schema.width, 0);
  }

  if (schema.strokes) {
    line.strokes = convertStrokes(schema.strokes);
  }
  if (schema.strokeWeight !== undefined) {
    line.strokeWeight = schema.strokeWeight;
  }

  return line;
}

/**
 * Build a Component node
 */
async function buildComponent(
  schema: ComponentNodeSchema
): Promise<ComponentNode> {
  const component = figma.createComponent();

  applyBaseProperties(component, schema);

  if (schema.width && schema.height) {
    component.resize(schema.width, schema.height);
  }

  if (schema.fills) {
    component.fills = convertFills(schema.fills);
  }

  if (schema.strokes) {
    component.strokes = convertStrokes(schema.strokes);
  }
  if (schema.strokeWeight !== undefined) {
    component.strokeWeight = schema.strokeWeight;
  }

  applyCornerRadius(component, schema);

  if (schema.effects) {
    component.effects = convertEffects(schema.effects);
  }

  // Auto-layout
  if (schema.layoutMode && schema.layoutMode !== "NONE") {
    component.layoutMode = schema.layoutMode;

    if (schema.primaryAxisSizingMode) {
      component.primaryAxisSizingMode =
        schema.primaryAxisSizingMode === "HUG" ? "AUTO" : "FIXED";
    }
    if (schema.counterAxisSizingMode) {
      component.counterAxisSizingMode =
        schema.counterAxisSizingMode === "HUG" ? "AUTO" : "FIXED";
    }
    if (schema.primaryAxisAlignItems) {
      component.primaryAxisAlignItems = schema.primaryAxisAlignItems;
    }
    if (schema.counterAxisAlignItems) {
      component.counterAxisAlignItems = schema.counterAxisAlignItems;
    }
    if (schema.paddingTop !== undefined)
      component.paddingTop = schema.paddingTop;
    if (schema.paddingRight !== undefined)
      component.paddingRight = schema.paddingRight;
    if (schema.paddingBottom !== undefined)
      component.paddingBottom = schema.paddingBottom;
    if (schema.paddingLeft !== undefined)
      component.paddingLeft = schema.paddingLeft;
    if (schema.itemSpacing !== undefined)
      component.itemSpacing = schema.itemSpacing;
  }

  // Build children
  if (schema.children && schema.children.length > 0) {
    for (const childSchema of schema.children) {
      const childNode = await buildNode(childSchema);
      component.appendChild(childNode);
    }
  }

  return component;
}

/**
 * Apply base properties common to all nodes
 */
function applyBaseProperties(node: SceneNode, schema: UINodeSchema): void {
  node.name = schema.name || node.name;

  if (schema.x !== undefined) node.x = schema.x;
  if (schema.y !== undefined) node.y = schema.y;
  if (schema.visible !== undefined) node.visible = schema.visible;
  if (schema.locked !== undefined) node.locked = schema.locked;

  // Rotation is only available on certain node types
  if (schema.rotation !== undefined && "rotation" in node) {
    (node as FrameNode).rotation = schema.rotation;
  }

  if (schema.opacity !== undefined && "opacity" in node) {
    (node as GeometryMixin & BlendMixin).opacity = schema.opacity;
  }
}

/**
 * Apply corner radius to nodes that support it
 */
function applyCornerRadius(
  node: RectangleNode | FrameNode | ComponentNode,
  schema: {
    cornerRadius?: number;
    topLeftRadius?: number;
    topRightRadius?: number;
    bottomLeftRadius?: number;
    bottomRightRadius?: number;
  }
): void {
  if (schema.cornerRadius !== undefined) {
    node.cornerRadius = schema.cornerRadius;
  } else if (
    schema.topLeftRadius !== undefined ||
    schema.topRightRadius !== undefined ||
    schema.bottomLeftRadius !== undefined ||
    schema.bottomRightRadius !== undefined
  ) {
    node.topLeftRadius = schema.topLeftRadius || 0;
    node.topRightRadius = schema.topRightRadius || 0;
    node.bottomLeftRadius = schema.bottomLeftRadius || 0;
    node.bottomRightRadius = schema.bottomRightRadius || 0;
  }
}

/**
 * Convert fills from schema format to Figma Paint array
 */
function convertFills(fills: Fill[]): Paint[] {
  return fills.map((fill) => {
    if (fill.type === "SOLID") {
      const solidFill = fill as SolidFill;
      return {
        type: "SOLID" as const,
        color: {
          r: Math.max(0, Math.min(1, solidFill.color.r)),
          g: Math.max(0, Math.min(1, solidFill.color.g)),
          b: Math.max(0, Math.min(1, solidFill.color.b)),
        },
        opacity: solidFill.opacity ?? 1,
      };
    } else {
      const gradientFill = fill as GradientFill;
      return {
        type: gradientFill.type,
        gradientStops: gradientFill.gradientStops.map((stop) => ({
          position: stop.position,
          color: {
            r: Math.max(0, Math.min(1, stop.color.r)),
            g: Math.max(0, Math.min(1, stop.color.g)),
            b: Math.max(0, Math.min(1, stop.color.b)),
            a: stop.color.a ?? 1,
          },
        })),
        gradientTransform: (gradientFill.gradientTransform as Transform) || [
          [1, 0, 0],
          [0, 1, 0],
        ],
      } as GradientPaint;
    }
  });
}

/**
 * Convert strokes from schema format to Figma Paint array
 */
function convertStrokes(strokes: Stroke[]): Paint[] {
  return strokes.map((stroke) => ({
    type: "SOLID" as const,
    color: {
      r: Math.max(0, Math.min(1, stroke.color.r)),
      g: Math.max(0, Math.min(1, stroke.color.g)),
      b: Math.max(0, Math.min(1, stroke.color.b)),
    },
    opacity: stroke.opacity ?? 1,
  }));
}

/**
 * Convert effects from schema format to Figma Effect array
 */
function convertEffects(effects: Effect[]): readonly globalThis.Effect[] {
  return effects.map((effect): globalThis.Effect => {
    switch (effect.type) {
      case "DROP_SHADOW": {
        const shadow = effect as DropShadowEffect;
        return {
          type: "DROP_SHADOW",
          color: {
            r: Math.max(0, Math.min(1, shadow.color?.r ?? 0)),
            g: Math.max(0, Math.min(1, shadow.color?.g ?? 0)),
            b: Math.max(0, Math.min(1, shadow.color?.b ?? 0)),
            a: shadow.color?.a ?? 0.25,
          },
          offset: { x: shadow.offset?.x ?? 0, y: shadow.offset?.y ?? 4 },
          radius: shadow.radius ?? 8,
          spread: shadow.spread ?? 0,
          visible: shadow.visible ?? true,
          blendMode: "NORMAL",
          showShadowBehindNode: true,
        };
      }
      case "INNER_SHADOW": {
        const innerShadow = effect as InnerShadowEffect;
        return {
          type: "INNER_SHADOW",
          color: {
            r: Math.max(0, Math.min(1, innerShadow.color?.r ?? 0)),
            g: Math.max(0, Math.min(1, innerShadow.color?.g ?? 0)),
            b: Math.max(0, Math.min(1, innerShadow.color?.b ?? 0)),
            a: innerShadow.color?.a ?? 0.25,
          },
          offset: {
            x: innerShadow.offset?.x ?? 0,
            y: innerShadow.offset?.y ?? 2,
          },
          radius: innerShadow.radius ?? 4,
          spread: innerShadow.spread ?? 0,
          visible: innerShadow.visible ?? true,
          blendMode: "NORMAL",
        };
      }
      case "LAYER_BLUR": {
        const blur = effect as BlurEffect;
        return {
          type: "LAYER_BLUR",
          radius: blur.radius ?? 4,
          visible: blur.visible ?? true,
          blurType: "NORMAL",
        } as globalThis.Effect;
      }
      case "BACKGROUND_BLUR": {
        const blur = effect as BlurEffect;
        return {
          type: "BACKGROUND_BLUR",
          radius: blur.radius ?? 4,
          visible: blur.visible ?? true,
          blurType: "NORMAL",
        } as globalThis.Effect;
      }
      default:
        // Return a basic blur as fallback
        return {
          type: "LAYER_BLUR",
          radius: 4,
          visible: true,
          blurType: "NORMAL",
        } as globalThis.Effect;
    }
  });
}

/**
 * Position node relative to current viewport
 */
export function positionInViewport(node: SceneNode): void {
  const viewport = figma.viewport.center;
  node.x = viewport.x - node.width / 2;
  node.y = viewport.y - node.height / 2;
}

/**
 * Zoom and scroll to show the node
 */
export function focusOnNode(node: SceneNode): void {
  figma.viewport.scrollAndZoomIntoView([node]);
}
