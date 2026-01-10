/**
 * Auto-Layout Physics Engine
 * Analyzes spatial relationships to determine intended layout structure.
 * Runs in the Figma Sandbox environment (code.ts).
 */

interface SpatialNode {
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    name: string;
    type: string;
}

interface AnalysisResult {
    messinessScore: number; // 0-1 (0 = perfect grid/list, 1 = chaos)
    suggestedStructure: 'ROW' | 'COLUMN' | 'GRID' | 'COMPLEX';
    groups: SpatialNode[][];
    explanation: string;
}

/**
 * Analyze selection to determine layout intent and messiness
 */
export function analyzeLayout(nodes: readonly SceneNode[]): AnalysisResult {
    // filter to relevant nodes (visible, not locked)
    const items: SpatialNode[] = nodes
        .filter(n => n.visible && !n.locked)
        .map(n => ({
            id: n.id,
            x: n.x,
            y: n.y,
            width: n.width,
            height: n.height,
            name: n.name,
            type: n.type
        }))
        .sort((a, b) => {
            // Sort by Y then X for logical reading order
            if (Math.abs(a.y - b.y) > 10) return a.y - b.y;
            return a.x - b.x;
        });

    if (items.length < 2) {
        return {
            messinessScore: 0,
            suggestedStructure: 'COMPLEX',
            groups: [items],
            explanation: "Single item selected"
        };
    }

    // 1. Detect Alignment
    const xAlignments = new Set<number>();
    const yAlignments = new Set<number>();

    // Tolerance for "close enough" alignment
    const TOLERANCE = 4;

    items.forEach(item => {
        // Quantize coordinates to detect alignment
        xAlignments.add(Math.round(item.x / TOLERANCE) * TOLERANCE);
        yAlignments.add(Math.round(item.y / TOLERANCE) * TOLERANCE);
    });

    // 2. Calculate Messiness
    // If every item has a unique X and unique Y, it's very messy (unless diagonal)
    // Ideally, N items should share M < N alignment lines
    const uniqueX = xAlignments.size;
    const uniqueY = yAlignments.size;
    const count = items.length;

    let score = 0;
    let structure: AnalysisResult['suggestedStructure'] = 'COMPLEX';

    // Check for Row (Vertical Alignment is consistent, Horizontal varies)
    // Ideally 1 unique Y, N unique X
    if (uniqueY === 1 && uniqueX === count) {
        structure = 'ROW';
        score = 0;
    }
    // Check for Column (Horizontal Alignment is consistent, Vertical varies)
    // Ideally 1 unique X, N unique Y
    else if (uniqueX === 1 && uniqueY === count) {
        structure = 'COLUMN';
        score = 0;
    }
    // Check for Grid
    else if (uniqueX < count && uniqueY < count) {
        structure = 'GRID';
        score = 0.2; // Grids are inherently more complex
    } else {
        // Calculate deviations from nearest neighbor
        score = Math.min(1.0, (uniqueX + uniqueY) / (count * 1.5));
    }

    return {
        messinessScore: score,
        suggestedStructure: structure,
        groups: [items],
        explanation: `Detected ${count} items with ${uniqueX} X-alignments and ${uniqueY} Y-alignments.`
    };
}

/**
 * Serialize selection for AI prompt
 * Returns a simplified JSON to save tokens, only containing necessary spatial data.
 */
export function serializeForAI(nodes: readonly SceneNode[]): string {
    const simplified = nodes.map(n => ({
        id: n.id,
        type: n.type,
        name: n.name,
        box: { x: Math.round(n.x), y: Math.round(n.y), w: Math.round(n.width), h: Math.round(n.height) },
        // @ts-ignore - access safe properties without throw
        text: n.type === 'TEXT' ? (n as TextNode).characters.substring(0, 20) : undefined,
        // @ts-ignore
        fill: 'fills' in n && n.fills[0]?.color ? 'colored' : 'transparent'
    }));

    return JSON.stringify(simplified, null, 2);
}
