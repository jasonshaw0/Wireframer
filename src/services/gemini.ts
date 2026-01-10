/**
 * Google Gemini API Service
 * Handles all communication with Gemini models for UI generation
 * With robust error handling, retries, and optimized configurations
 */

import type {
  GeminiRequest,
  GeminiResponse,
  GeminiError,
  GeminiGenerationConfig,
} from "../types/gemini";
import type {
  GeneratedUISchema,
  GeminiModel,
  GenerationRequest,
} from "../types/ui-schema";
import {
  getUIGenerationPrompt,
  getIterativeRefinementPrompt,
} from "../prompts/system";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

// Retry configuration
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const REQUEST_TIMEOUT_MS = 60000; // 60 second timeout

export class GeminiService {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  setApiKey(apiKey: string): void {
    this.apiKey = apiKey;
  }

  /**
   * Generate UI from a natural language prompt
   */
  async generateUI(request: GenerationRequest): Promise<GeneratedUISchema> {
    const systemPrompt = getUIGenerationPrompt(request);

    const geminiRequest: GeminiRequest = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: request.prompt }],
        },
      ],
      generationConfig: this.getGenerationConfig(request.model),
    };

    const response = await this.callAPI(request.model, geminiRequest);
    return this.parseUIResponse(response);
  }

  /**
   * Iteratively refine an existing UI based on feedback
   */
  async refineUI(
    currentSchema: GeneratedUISchema,
    refinementPrompt: string,
    model: GeminiModel
  ): Promise<GeneratedUISchema> {
    const systemPrompt = getIterativeRefinementPrompt();

    // Compress the schema to reduce tokens
    const compactSchema = this.compactSchema(currentSchema);

    const geminiRequest: GeminiRequest = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Current UI Schema:\n${JSON.stringify(
                compactSchema
              )}\n\nRefinement request: ${refinementPrompt}`,
            },
          ],
        },
      ],
      generationConfig: this.getGenerationConfig(model),
    };

    const response = await this.callAPI(model, geminiRequest);
    return this.parseUIResponse(response);
  }

  /**
   * Generate multiple variants of a UI component
   */
  async generateVariants(
    basePrompt: string,
    variantCount: number,
    model: GeminiModel
  ): Promise<GeneratedUISchema[]> {
    const systemPrompt = `You are a UI design expert. Generate ${variantCount} distinct variations of the requested UI component.
Each variant should have a different visual approach while maintaining the same functionality.
Return a JSON object with a "variants" array containing ${variantCount} complete UI schemas.

Each schema must follow the standard UI schema format with these node types:
- FRAME: Container with optional auto-layout (layoutMode: HORIZONTAL | VERTICAL | NONE)
- RECTANGLE: Basic shape with fills, strokes, cornerRadius
- TEXT: Text content with textStyle (fontFamily, fontWeight, fontSize)
- ELLIPSE: Circular/oval shapes

Colors use RGB values from 0-1 (e.g., {r: 0.2, g: 0.4, b: 1}).

Return ONLY valid JSON, no markdown.`;

    const geminiRequest: GeminiRequest = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: basePrompt }],
        },
      ],
      generationConfig: {
        ...this.getGenerationConfig(model),
        responseMimeType: "application/json",
      },
    };

    const response = await this.callAPI(model, geminiRequest);
    const parsed = this.parseJSONResponse(response);

    if (parsed.variants && Array.isArray(parsed.variants)) {
      return parsed.variants;
    }

    throw new Error("Invalid variants response format");
  }

  /**
   * Analyze existing Figma selection and suggest improvements
   */
  async analyzeAndSuggest(
    selectionDescription: string,
    model: GeminiModel
  ): Promise<{ suggestions: string[]; improvedSchema?: GeneratedUISchema }> {
    const systemPrompt = `You are a UI/UX expert. Analyze the described Figma selection and provide:
1. A list of specific, actionable improvement suggestions
2. Optionally, an improved UI schema if significant changes are recommended

Return JSON with:
- "suggestions": string[] - List of improvement suggestions
- "improvedSchema": (optional) GeneratedUISchema - Improved version if warranted

Focus on:
- Visual hierarchy and spacing
- Accessibility (contrast, touch targets)
- Consistency with modern design patterns
- Responsiveness considerations`;

    const geminiRequest: GeminiRequest = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: `Analyze this UI:\n${selectionDescription}` }],
        },
      ],
      generationConfig: {
        ...this.getGenerationConfig(model),
        responseMimeType: "application/json",
      },
    };

    const response = await this.callAPI(model, geminiRequest);
    const result = this.parseJSONResponse(response);
    return {
      suggestions: (result.suggestions as string[]) || [],
      improvedSchema: result.improvedSchema as GeneratedUISchema | undefined,
    };
  }

  /**
   * Generate placeholder copy for UI elements
   */
  async generateCopy(
    context: string,
    elements: string[],
    model: GeminiModel
  ): Promise<Record<string, string>> {
    const systemPrompt = `You are a UX writer. Generate appropriate placeholder copy for UI elements.
Return JSON mapping element names to their suggested copy.
Keep text concise and action-oriented for buttons, clear and helpful for labels.`;

    const geminiRequest: GeminiRequest = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Context: ${context}\n\nElements needing copy:\n${elements.join(
                "\n"
              )}`,
            },
          ],
        },
      ],
      generationConfig: {
        ...this.getGenerationConfig(model),
        responseMimeType: "application/json",
      },
    };

    const response = await this.callAPI(model, geminiRequest);
    const result = this.parseJSONResponse(response);
    // Convert to Record<string, string>
    const copy: Record<string, string> = {};
    for (const [key, value] of Object.entries(result)) {
      if (typeof value === "string") {
        copy[key] = value;
      }
    }
    return copy;
  }

  /**
   * Generate UI from an image (Screenshot to Figma)
   */
  async generateFromImage(
    imageBase64: string,
    additionalPrompt: string = "",
    model: GeminiModel = "gemini-2.0-flash"
  ): Promise<GeneratedUISchema> {
    const systemPrompt = `You are an expert UI engineer. Analyze this screenshot and reconstruct it as a scalable Figma UI schema.
    
    1. Identify the layout structure (Rows, Columns, Grids).
    2. Detect standard components (Buttons, Inputs, Cards).
    3. Approximate colors and whitespace.
    
    Return a valid JSON UI schema matching the interface. Use "FRAME" for containers with auto-layout.
    Ensure "layoutMode" is set correctly (HORIZONTAL/VERTICAL) for containers.`;

    const geminiRequest: GeminiRequest = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: imageBase64,
              },
            },
            {
              text: additionalPrompt || "Recreate this UI in Figma",
            },
          ],
        },
      ],
      generationConfig: {
        ...this.getGenerationConfig(model),
        responseMimeType: "application/json",
      },
    };

    const response = await this.callAPI(model, geminiRequest);
    return this.parseUIResponse(response);
  }

  /**
   * Test the connection to the Gemini API
   * Used for validating API keys and model access
   */
  async testConnection(model: GeminiModel): Promise<{ success: boolean; message: string }> {
    try {
      const geminiRequest: GeminiRequest = {
        contents: [
          {
            role: "user",
            parts: [{ text: "Ping" }],
          },
        ],
        generationConfig: {
          maxOutputTokens: 1,
        },
      };

      const endpoint = `${API_BASE}/${model}:generateContent?key=${this.apiKey}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(geminiRequest),
      });

      if (!response.ok) {
        const error: GeminiError = await response.json();
        const errorMessage = error.error?.message || response.statusText;

        if (response.status === 400) return { success: false, message: "Invalid Request: Check Model ID" };
        if (response.status === 401) return { success: false, message: "Invalid API Key" };
        if (response.status === 403) return { success: false, message: "Access Denied (Quota/Geo)" };
        if (response.status === 404) return { success: false, message: `Model Not Found: ${model}` };

        return { success: false, message: `Error ${response.status}: ${errorMessage}` };
      }

      return { success: true, message: "Connected successfully" };
    } catch (e) {
      return { success: false, message: e instanceof Error ? e.message : "Network Error" };
    }
  }

  /**
   * Make API call to Gemini with retry logic and timeout
   */
  private async callAPI(
    model: GeminiModel,
    request: GeminiRequest
  ): Promise<GeminiResponse> {
    const endpoint = `${API_BASE}/${model}:generateContent?key=${this.apiKey}`;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(
          () => controller.abort(),
          REQUEST_TIMEOUT_MS
        );

        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(request),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const error: GeminiError = await response.json();
          const errorMessage = error.error?.message || "Unknown API error";

          // Don't retry on authentication or quota errors
          if (response.status === 401 || response.status === 403) {
            throw new Error(`API Key Error: ${errorMessage}`);
          }
          if (response.status === 429) {
            throw new Error(`Rate limited. Please wait and try again.`);
          }

          // Retry on server errors
          if (response.status >= 500 && attempt < MAX_RETRIES) {
            lastError = new Error(
              `Server Error (${response.status}): ${errorMessage}`
            );
            await this.delay(RETRY_DELAY_MS * attempt);
            continue;
          }

          throw new Error(`Gemini API Error: ${errorMessage}`);
        }

        return response.json();
      } catch (error) {
        if (error instanceof Error) {
          // Handle abort/timeout
          if (error.name === "AbortError") {
            lastError = new Error(
              "Request timed out. Try a simpler prompt or faster model."
            );
            if (attempt < MAX_RETRIES) {
              await this.delay(RETRY_DELAY_MS * attempt);
              continue;
            }
          }
          // Handle network errors
          if (
            error.message.includes("fetch") ||
            error.message.includes("network")
          ) {
            lastError = new Error("Network error. Check your connection.");
            if (attempt < MAX_RETRIES) {
              await this.delay(RETRY_DELAY_MS * attempt);
              continue;
            }
          }
          // Re-throw non-retryable errors
          if (
            error.message.includes("API Key") ||
            error.message.includes("Rate limited")
          ) {
            throw error;
          }
          lastError = error;
        }

        if (attempt < MAX_RETRIES) {
          await this.delay(RETRY_DELAY_MS * attempt);
        }
      }
    }

    throw (
      lastError ||
      new Error("Failed to call Gemini API after multiple attempts")
    );
  }

  /**
   * Delay helper for retries
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Compact schema to reduce token usage
   */
  private compactSchema(schema: GeneratedUISchema): GeneratedUISchema {
    return JSON.parse(
      JSON.stringify(schema, (key, value) => {
        // Remove null/undefined values
        if (value === null || value === undefined) return undefined;
        // Remove empty arrays
        if (Array.isArray(value) && value.length === 0) return undefined;
        // Round numbers to 2 decimal places
        if (typeof value === "number") return Math.round(value * 100) / 100;
        return value;
      })
    );
  }

  /**
   * Get optimized generation config based on model
   */
  private getGenerationConfig(model: GeminiModel): GeminiGenerationConfig {
    // Base config optimized for structured JSON output
    const baseConfig: GeminiGenerationConfig = {
      temperature: 0.4, // Lower temperature for more consistent JSON
      topK: 32,
      topP: 0.9,
      responseMimeType: "application/json",
    };

    // Model-specific optimizations
    switch (model) {
      case "gemini-3-pro-preview":
        // Highest quality, use for complex UIs
        return {
          ...baseConfig,
          maxOutputTokens: 32768,
          temperature: 0.5,
          topK: 40,
        };
      case "gemini-2.5-flash-lite":
        // Fast and capable, good default
        return {
          ...baseConfig,
          maxOutputTokens: 16384,
          temperature: 0.4,
        };
      case "gemini-3-flash-preview":
        // Fastest, use for quick iterations
        return {
          ...baseConfig,
          maxOutputTokens: 8192,
          temperature: 0.3, // Even lower for speed
        };
      default:
        return { ...baseConfig, maxOutputTokens: 16384 };
    }
  }

  /**
   * Parse Gemini response to UI schema with validation
   */
  private parseUIResponse(response: GeminiResponse): GeneratedUISchema {
    const content = response.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!content) {
      throw new Error("Empty response from Gemini");
    }

    let parsed: GeneratedUISchema | undefined;

    try {
      // Try to parse as JSON directly
      parsed = JSON.parse(content);
    } catch (e) {
      // Try to extract JSON from markdown code blocks
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        try {
          parsed = JSON.parse(jsonMatch[1].trim());
        } catch (e2) {
          // Continue to next fallback
        }
      }

      if (!parsed) {
        // Try to find JSON object in the text
        const objectMatch = content.match(/\{[\s\S]*\}/);
        if (objectMatch) {
          try {
            parsed = JSON.parse(objectMatch[0]);
          } catch (e3) {
            throw new Error("Could not parse UI schema from response");
          }
        } else {
          throw new Error("Could not find valid JSON in response");
        }
      }
    }

    // Validate the parsed schema has required fields
    if (!parsed || !parsed.rootNode) {
      throw new Error("Invalid schema: missing rootNode");
    }

    if (!parsed.rootNode.type) {
      (parsed.rootNode as any).type = "FRAME"; // Default to FRAME
    }

    // Ensure name exists
    if (!parsed.name) {
      parsed.name = "Generated UI";
    }

    return parsed;
  }

  /**
   * Parse generic JSON response
   */
  private parseJSONResponse(response: GeminiResponse): Record<string, unknown> {
    const content = response.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!content) {
      throw new Error("Empty response from Gemini");
    }

    try {
      return JSON.parse(content);
    } catch (e) {
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[1].trim());
      }

      const objectMatch = content.match(/\{[\s\S]*\}/);
      if (objectMatch) {
        return JSON.parse(objectMatch[0]);
      }

      throw new Error("Could not parse JSON from response");
    }
  }
}

// Singleton instance
let geminiServiceInstance: GeminiService | null = null;

export function getGeminiService(apiKey?: string): GeminiService {
  if (!geminiServiceInstance && apiKey) {
    geminiServiceInstance = new GeminiService(apiKey);
  } else if (apiKey && geminiServiceInstance) {
    geminiServiceInstance.setApiKey(apiKey);
  }

  if (!geminiServiceInstance) {
    throw new Error(
      "Gemini service not initialized. Please provide an API key."
    );
  }

  return geminiServiceInstance;
}
