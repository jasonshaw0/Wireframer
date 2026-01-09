/**
 * Google Gemini API Types
 */

export interface GeminiRequest {
  contents: GeminiContent[];
  generationConfig?: GeminiGenerationConfig;
  safetySettings?: GeminiSafetySetting[];
  systemInstruction?: GeminiContent;
}

export interface GeminiContent {
  role?: "user" | "model";
  parts: GeminiPart[];
}

export interface GeminiPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface GeminiGenerationConfig {
  temperature?: number;
  topK?: number;
  topP?: number;
  maxOutputTokens?: number;
  stopSequences?: string[];
  responseMimeType?: string;
  responseSchema?: Record<string, unknown>;
}

export interface GeminiSafetySetting {
  category:
    | "HARM_CATEGORY_HARASSMENT"
    | "HARM_CATEGORY_HATE_SPEECH"
    | "HARM_CATEGORY_SEXUALLY_EXPLICIT"
    | "HARM_CATEGORY_DANGEROUS_CONTENT";
  threshold:
    | "BLOCK_NONE"
    | "BLOCK_LOW_AND_ABOVE"
    | "BLOCK_MEDIUM_AND_ABOVE"
    | "BLOCK_ONLY_HIGH";
}

export interface GeminiResponse {
  candidates: GeminiCandidate[];
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
  modelVersion?: string;
}

export interface GeminiCandidate {
  content: GeminiContent;
  finishReason?:
    | "FINISH_REASON_UNSPECIFIED"
    | "STOP"
    | "MAX_TOKENS"
    | "SAFETY"
    | "RECITATION"
    | "OTHER";
  safetyRatings?: GeminiSafetyRating[];
  citationMetadata?: {
    citationSources: Array<{
      startIndex?: number;
      endIndex?: number;
      uri?: string;
      license?: string;
    }>;
  };
}

export interface GeminiSafetyRating {
  category: string;
  probability: "NEGLIGIBLE" | "LOW" | "MEDIUM" | "HIGH";
  blocked?: boolean;
}

export interface GeminiError {
  error: {
    code: number;
    message: string;
    status: string;
    details?: Array<{
      "@type": string;
      reason?: string;
      domain?: string;
      metadata?: Record<string, string>;
    }>;
  };
}

// Model configurations
export interface GeminiModelConfig {
  id: string;
  name: string;
  description: string;
  maxTokens: number;
  inputPricePerMillion: number;
  outputPricePerMillion: number;
  bestFor: string[];
}

export const GEMINI_MODELS: Record<string, GeminiModelConfig> = {
  "gemini-2.0-flash": {
    id: "gemini-2.5-flash-lite",
    name: "Gemini 2.0 Flash Lite",
    description: "Fast and efficient for quick UI tasks",
    maxTokens: 8192,
    inputPricePerMillion: 0.075,
    outputPricePerMillion: 0.3,
    bestFor: ["Quick iterations", "Simple components", "Fast prototyping"],
  },
  "gemini-3-flash-preview": {
    id: "gemini-3-flash-preview",
    name: "Gemini 3 Flash",
    description: "Balanced speed and quality for most UI tasks",
    maxTokens: 16384,
    inputPricePerMillion: 0.075,
    outputPricePerMillion: 0.3,
    bestFor: ["Component generation", "Medium layouts", "Prototyping"],
  },
  "gemini-3-pro-preview": {
    id: "gemini-3-pro-preview",
    name: "Gemini 3 Pro",
    description: "Highest quality for complex UI designs",
    maxTokens: 32768,
    inputPricePerMillion: 1.25,
    outputPricePerMillion: 5.0,
    bestFor: ["Complex layouts", "Full page designs", "Design systems"],
  },
};

// API endpoint helper
export function getGeminiEndpoint(
  model: string,
  streaming: boolean = false
): string {
  const action = streaming ? "streamGenerateContent" : "generateContent";
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:${action}`;
}
