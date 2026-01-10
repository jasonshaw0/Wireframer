/**
 * Gemini UI Studio - Main Plugin Code
 * Runs in Figma's sandbox with access to the document API
 */

import {
  buildUIFromSchema,
  positionInViewport,
  focusOnNode,
} from "./services/figma-builder";
import type { GeneratedUISchema, PluginMessage } from "./types/ui-schema";
import { analyzeLayout, serializeForAI } from "./services/layout-engine";

// ============================================================================
// Plugin Configuration
// ============================================================================

const PLUGIN_WIDTH = 420;
const PLUGIN_HEIGHT = 640;
const STORAGE_KEY_API = "gemini-api-key";

// Track the last created node for refinement
let lastCreatedNodeId: string | null = null;

// ============================================================================
// Plugin Initialization
// ============================================================================

// Show the UI
figma.showUI(__html__, {
  width: PLUGIN_WIDTH,
  height: PLUGIN_HEIGHT,
  themeColors: true,
  title: "Gemini UI Studio",
});

// Notify user
figma.notify("Gemini UI Studio loaded", { timeout: 2000 });

// ============================================================================
// Message Handlers
// ============================================================================

figma.ui.onmessage = async (msg: PluginMessage) => {
  try {
    switch (msg.type) {
      case "create-ui":
        await handleCreateUI(msg.data as GeneratedUISchema);
        break;

      case "update-ui":
        await handleUpdateUI(
          msg.data as { schema: GeneratedUISchema; nodeId: string }
        );
        break;

      case "save-api-key":
        await handleSaveApiKey(msg.data as string);
        break;

      case "load-api-key":
        await handleLoadApiKey();
        break;

      case "get-selection":
        handleGetSelection();
        break;

      case "analyze-selection":
        await handleAnalyzeSelection();
        break;

      case "resize-ui":
        handleResizeUI(msg.data as { width: number; height: number });
        break;

      case "minimize-ui":
        // Minimize to a small floating icon
        figma.ui.resize(40, 40);
        break;

      case "restore-ui":
        // Restore to saved or default size
        const savedSize = msg.data as { width: number; height: number } | undefined;
        figma.ui.resize(
          savedSize?.width || PLUGIN_WIDTH,
          savedSize?.height || PLUGIN_HEIGHT
        );
        break;

      case "notify":
        handleNotify(msg.data as { message: string; error?: boolean });
        break;

      case "export-code":
        await handleExportCode();
        break;

      case "get-last-node":
        await handleGetLastNode();
        break;

      case "delete-node":
        await handleDeleteNode(msg.data as string);
        break;

      case "duplicate-node":
        await handleDuplicateNode(msg.data as string);
        break;

      case "fix-selection-layout":
        handleFixSelectionLayout();
        break;

      default:
        console.warn("Unknown message type:", msg.type);
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    console.error("Plugin error:", error);
    figma.notify(`Error: ${errorMessage}`, { error: true });
  }
};

// ============================================================================
// Handler Functions
// ============================================================================

/**
 * Create UI from generated schema (new design)
 */
async function handleCreateUI(schema: GeneratedUISchema): Promise<void> {
  if (!schema || !schema.rootNode) {
    throw new Error("Invalid UI schema");
  }

  // Show loading notification
  const loadingNotify = figma.notify("Creating UI...", {
    timeout: Infinity,
  });

  try {
    // Progress callback for live feed
    const onProgress = async (type: string, name: string) => {
      figma.ui.postMessage({
        type: "build-progress",
        data: { type, name },
      });
      // Small delay to allow UI updates and make the build process visible
      await new Promise((resolve) => setTimeout(resolve, 15));
    };

    // Build the Figma nodes from schema
    const rootNode = await buildUIFromSchema(schema, onProgress);

    // Add to current page
    figma.currentPage.appendChild(rootNode);

    // Position in viewport center
    positionInViewport(rootNode);

    // Select the new node
    figma.currentPage.selection = [rootNode];

    // Zoom to fit
    focusOnNode(rootNode);

    // Track the created node for refinement
    lastCreatedNodeId = rootNode.id;

    // Send the node ID back to UI for tracking
    figma.ui.postMessage({
      type: "node-created",
      data: { nodeId: rootNode.id, name: schema.name },
    });

    // Success notification
    loadingNotify.cancel();
    figma.notify(`Created "${schema.name}"`, { timeout: 3000 });
  } catch (error) {
    loadingNotify.cancel();
    throw error;
  }
}

/**
 * Update existing UI from schema (refinement mode)
 */
async function handleUpdateUI(data: {
  schema: GeneratedUISchema;
  nodeId: string;
}): Promise<void> {
  const { schema, nodeId } = data;

  if (!schema || !schema.rootNode) {
    throw new Error("Invalid UI schema");
  }

  // Find the existing node (use async version for dynamic page access)
  const existingNode = (await figma.getNodeByIdAsync(
    nodeId
  )) as SceneNode | null;

  if (!existingNode) {
    // Node was deleted, create new one instead
    figma.notify("Original design not found, creating new", { timeout: 2000 });
    return handleCreateUI(schema);
  }

  const loadingNotify = figma.notify("Updating design...", {
    timeout: Infinity,
  });

  try {
    // Store position of existing node
    const oldX = existingNode.x;
    const oldY = existingNode.y;

    // Progress callback for live feed
    const onProgress = async (type: string, name: string) => {
      figma.ui.postMessage({
        type: "build-progress",
        data: { type, name },
      });
      // Small delay to allow UI updates and make the build process visible
      await new Promise((resolve) => setTimeout(resolve, 15));
    };

    // Build new node from updated schema
    const newNode = await buildUIFromSchema(schema, onProgress);

    // Position at same location as old node
    newNode.x = oldX;
    newNode.y = oldY;

    // Add to page
    figma.currentPage.appendChild(newNode);

    // Remove old node
    existingNode.remove();

    // Select new node
    figma.currentPage.selection = [newNode];
    focusOnNode(newNode);

    // Update tracked node ID
    lastCreatedNodeId = newNode.id;

    // Notify UI of updated node
    figma.ui.postMessage({
      type: "node-updated",
      data: { nodeId: newNode.id, name: schema.name },
    });

    loadingNotify.cancel();
    figma.notify(`Updated "${schema.name}"`, { timeout: 3000 });
  } catch (error) {
    loadingNotify.cancel();
    throw error;
  }
}

/**
 * Save API key to client storage
 */
async function handleSaveApiKey(apiKey: string): Promise<void> {
  await figma.clientStorage.setAsync(STORAGE_KEY_API, apiKey);

  if (apiKey) {
    figma.notify("API key saved", { timeout: 2000 });
  } else {
    figma.notify("API key removed", { timeout: 2000 });
  }
}

/**
 * Load API key from client storage
 */
async function handleLoadApiKey(): Promise<void> {
  const apiKey = await figma.clientStorage.getAsync(STORAGE_KEY_API);

  figma.ui.postMessage({
    type: "api-key-loaded",
    data: apiKey || "",
  });
}

/**
 * Get current selection and send to UI
 */
function handleGetSelection(): void {
  const selection = figma.currentPage.selection;

  if (selection.length === 0) {
    figma.ui.postMessage({
      type: "selection-changed",
      data: null,
    });
    return;
  }

  // Serialize selection info
  const selectionInfo = selection.map((node) => ({
    id: node.id,
    name: node.name,
    type: node.type,
    width: "width" in node ? node.width : 0,
    height: "height" in node ? node.height : 0,
  }));

  figma.ui.postMessage({
    type: "selection-changed",
    data: selectionInfo,
  });
}

/**
 * Get last created node info
 */
async function handleGetLastNode(): Promise<void> {
  if (lastCreatedNodeId) {
    const node = await figma.getNodeByIdAsync(lastCreatedNodeId);
    if (node) {
      figma.ui.postMessage({
        type: "last-node-info",
        data: {
          nodeId: lastCreatedNodeId,
          name: node.name,
          exists: true,
        },
      });
      return;
    }
  }

  figma.ui.postMessage({
    type: "last-node-info",
    data: { exists: false },
  });
}

/**
 * Delete a node by ID
 */
async function handleDeleteNode(nodeId: string): Promise<void> {
  const node = (await figma.getNodeByIdAsync(nodeId)) as SceneNode | null;
  if (node) {
    node.remove();
    if (lastCreatedNodeId === nodeId) {
      lastCreatedNodeId = null;
    }
    figma.notify("Design deleted", { timeout: 2000 });
    figma.ui.postMessage({ type: "node-deleted", data: nodeId });
  }
}

/**
 * Duplicate a node by ID
 */
async function handleDuplicateNode(nodeId: string): Promise<void> {
  const node = (await figma.getNodeByIdAsync(nodeId)) as SceneNode | null;
  if (node) {
    const clone = node.clone();
    clone.x += 20;
    clone.y += 20;
    figma.currentPage.selection = [clone];
    focusOnNode(clone);
    figma.notify("Design duplicated", { timeout: 2000 });
  }
}

/**
 * Analyze current selection for AI suggestions
 */
async function handleAnalyzeSelection(): Promise<void> {
  const selection = figma.currentPage.selection;

  if (selection.length === 0) {
    figma.notify("Please select something to analyze", { error: true });
    return;
  }

  // Build a description of the selection for AI analysis
  const description = await describeSelection(selection);

  figma.ui.postMessage({
    type: "selection-analyzed",
    data: description,
  });
}

/**
 * Handle Auto-Layout Fix Request
 */
function handleFixSelectionLayout(): void {
  const selection = figma.currentPage.selection;

  if (selection.length === 0) {
    figma.notify("Please select items to fix", { error: true });
    return;
  }

  const analysis = analyzeLayout(selection);
  const serialized = serializeForAI(selection);

  figma.ui.postMessage({
    type: "layout-analysis-complete",
    data: { analysis, serialized },
  });

  figma.notify(`Analyzed ${selection.length} items. Messiness: ${Math.round(analysis.messinessScore * 100)}%`);
}

/**
 * Resize the plugin UI with type safety
 */
function handleResizeUI(size: { width: number; height: number }): void {
  // Ensure numeric types
  const width =
    typeof size.width === "number"
      ? size.width
      : parseInt(String(size.width), 10) || 400;
  const height =
    typeof size.height === "number"
      ? size.height
      : parseInt(String(size.height), 10) || 600;

  // Clamp to reasonable bounds
  const safeWidth = Math.max(300, Math.min(800, width));
  const safeHeight = Math.max(400, Math.min(1200, height));

  figma.ui.resize(safeWidth, safeHeight);
}

/**
 * Show notification from UI
 */
function handleNotify(data: { message: string; error?: boolean }): void {
  figma.notify(data.message, { error: data.error });
}

/**
 * Export selected frame as code (placeholder for future feature)
 */
async function handleExportCode(): Promise<void> {
  const selection = figma.currentPage.selection;

  if (selection.length === 0) {
    figma.notify("Please select a frame to export", { error: true });
    return;
  }

  // TODO: Implement code export
  figma.notify("Code export coming soon!", { timeout: 3000 });
}

// ============================================================================
// Selection Listener
// ============================================================================

// ============================================================================
// Selection Listener
// ============================================================================

let selectionTimeout: number | undefined;

figma.on("selectionchange", () => {
  handleGetSelection();

  if (selectionTimeout) clearTimeout(selectionTimeout);
  // @ts-ignore - setTimeout returns number in this env, but types might say NodeJS.Timeout
  selectionTimeout = setTimeout(() => {
    handleSelectionContext();
  }, 500);
});

function handleSelectionContext() {
  const selection = figma.currentPage.selection;

  const context = {
    count: selection.length,
    type: selection.length === 1 ? selection[0].type : (selection.length > 0 ? 'MULTIPLE' : 'EMPTY'),
    hasAutoLayout: selection.length === 1 && 'layoutMode' in selection[0] && (selection[0] as FrameNode).layoutMode !== 'NONE',
    text: selection.length === 1 && selection[0].type === 'TEXT' ? (selection[0] as TextNode).characters.substring(0, 50) : undefined,
    name: selection.length === 1 ? selection[0].name : undefined
  };

  figma.ui.postMessage({
    type: "selection-context-update",
    data: context,
  });
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a text description of selected nodes for AI analysis
 */
async function describeSelection(nodes: readonly SceneNode[]): Promise<string> {
  const descriptions: string[] = [];

  for (const node of nodes) {
    descriptions.push(await describeNode(node, 0));
  }

  return descriptions.join("\n\n");
}

/**
 * Recursively describe a node
 */
async function describeNode(node: SceneNode, depth: number): Promise<string> {
  const indent = "  ".repeat(depth);
  const lines: string[] = [];

  // Basic info
  lines.push(`${indent}${node.type}: "${node.name}"`);

  // Dimensions
  if ("width" in node && "height" in node) {
    lines.push(
      `${indent}  Size: ${Math.round(node.width)}x${Math.round(node.height)}`
    );
  }

  // Fills
  if ("fills" in node && Array.isArray(node.fills) && node.fills.length > 0) {
    const fill = node.fills[0];
    if (fill.type === "SOLID") {
      const { r, g, b } = fill.color;
      const hex = rgbToHex(r, g, b);
      lines.push(`${indent}  Fill: ${hex}`);
    }
  }

  // Text content
  if (node.type === "TEXT") {
    const textNode = node as TextNode;
    const preview = textNode.characters.slice(0, 50);
    lines.push(
      `${indent}  Text: "${preview}${textNode.characters.length > 50 ? "..." : ""
      }"`
    );
    lines.push(`${indent}  Font size: ${String(textNode.fontSize)}`);
  }

  // Auto-layout
  if ("layoutMode" in node && node.layoutMode !== "NONE") {
    lines.push(`${indent}  Layout: ${node.layoutMode}`);
    if ("itemSpacing" in node) {
      lines.push(`${indent}  Spacing: ${node.itemSpacing}`);
    }
  }

  // Children
  if ("children" in node && node.children.length > 0) {
    lines.push(`${indent}  Children (${node.children.length}):`);
    for (const child of node.children.slice(0, 10)) {
      // Limit to 10 children
      lines.push(await describeNode(child, depth + 2));
    }
    if (node.children.length > 10) {
      lines.push(`${indent}    ... and ${node.children.length - 10} more`);
    }
  }

  return lines.join("\n");
}

/**
 * Convert RGB (0-1) to hex
 */
function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.round(n * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

// ============================================================================
// Cleanup
// ============================================================================

// Handle plugin close
figma.on("close", () => {
  // Any cleanup needed
});
