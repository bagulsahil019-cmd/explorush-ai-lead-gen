const DEFAULT_BASE_URL = "http://localhost:11434";
const DEFAULT_TIMEOUT_MS = 30000;

export interface OllamaStatus {
  configured: boolean;
  reachable: boolean;
  model: string;
  installedModels: string[];
  error?: string;
}

function baseUrl() {
  return (process.env.OLLAMA_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "");
}

export function ollamaModel() {
  return process.env.OLLAMA_MODEL?.trim() || "";
}

export async function listOllamaModels(timeoutMs = 8000): Promise<string[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl()}/api/tags`, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) throw new Error(`Ollama tags returned HTTP ${response.status}`);
    const data = (await response.json()) as { models?: Array<{ name?: string }> };
    return (data.models || []).map((model) => model.name || "").filter(Boolean);
  } finally {
    clearTimeout(timeout);
  }
}

export async function getOllamaStatus(): Promise<OllamaStatus> {
  const model = ollamaModel();
  try {
    const installedModels = await listOllamaModels();
    return {
      configured: Boolean(model),
      reachable: true,
      model,
      installedModels,
      error: model && !installedModels.some((name) => name === model || name.split(":")[0] === model.split(":")[0])
        ? `Configured model "${model}" is not installed.`
        : undefined,
    };
  } catch (error) {
    return { configured: Boolean(model), reachable: false, model, installedModels: [], error: error instanceof Error ? error.message : "Ollama is unavailable." };
  }
}

export async function ollamaChat(input: {
  system: string;
  prompt: string;
  temperature?: number;
  timeoutMs?: number;
}): Promise<{ text: string; model: string }> {
  const model = ollamaModel();
  if (!model) throw new Error("OLLAMA_MODEL is not configured.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), input.timeoutMs || Number(process.env.OLLAMA_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl()}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        format: "json",
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.prompt },
        ],
        options: { temperature: input.temperature ?? 0.45 },
      }),
    });
    if (!response.ok) throw new Error(`Ollama chat returned HTTP ${response.status}`);
    const data = (await response.json()) as { message?: { content?: string }; model?: string };
    const text = data.message?.content?.trim();
    if (!text) throw new Error("Ollama returned an empty response.");
    return { text, model: data.model || model };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("Ollama request timed out.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function parseOllamaJson<T>(text: string): T {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  return JSON.parse(cleaned) as T;
}
