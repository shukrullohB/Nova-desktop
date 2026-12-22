import { useEffect, useState } from "react";
import type { AISettingsResponse, AISettingsUpdate, InstalledAIModel } from "@/features/assistant/aiSettingsApi";

interface AISettingsPanelProps {
  settings: AISettingsResponse | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  onRefresh: () => void;
  onApply: (settings: AISettingsUpdate) => Promise<boolean>;
}

function formatSize(bytes: number | null): string | null {
  if (bytes === null) return null;
  const gib = bytes / (1024 ** 3);
  return gib >= 1 ? `${gib.toFixed(1)} GB` : `${(bytes / (1024 ** 2)).toFixed(0)} MB`;
}

function modelDescription(model: InstalledAIModel): string {
  const details = [model.parameter_size, model.quantization_level, formatSize(model.size_bytes)].filter(Boolean);
  return details.join(" · ");
}

export function AISettingsPanel({ settings, loading, saving, error, onRefresh, onApply }: AISettingsPanelProps) {
  const [draft, setDraft] = useState<AISettingsUpdate>({
    provider: "mock", model: null, temperature: null, max_output_tokens: null,
  });

  useEffect(() => {
    if (settings) setDraft(settings.active);
  }, [settings]);

  const models = settings?.ollama.installed_models ?? [];
  const selectedModel = models.find((model) => model.name === draft.model);
  const modelNeedsRefresh = draft.provider === "ollama" && (!draft.model || !selectedModel);
  const canApply = !saving && !loading && (draft.provider === "mock" || (
    Boolean(settings?.ollama.available) && Boolean(selectedModel)
  ));

  const apply = () => {
    const update: AISettingsUpdate = draft.provider === "mock"
      ? { provider: "mock", model: null, temperature: null, max_output_tokens: null }
      : draft;
    void onApply(update);
  };

  return (
    <section aria-label="AI settings" className="space-y-3 text-[11px]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-nova-text">Active provider</p>
          <p className="mt-0.5 truncate text-nova-muted">
            {settings?.active.provider === "ollama"
              ? settings.ollama.available ? `Ollama · ${settings.active.model ?? "model unavailable"}` : "Ollama offline"
              : settings?.active.provider === "mock" ? "Mock provider · Local testing" : "Not loaded"}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading || saving}
          className="shrink-0 rounded-md border border-nova-border px-2 py-1 text-[10px] text-nova-muted hover:bg-white/[0.05] hover:text-nova-text disabled:opacity-50"
        >{loading ? "Checking…" : "Refresh"}</button>
      </div>

      {loading && !settings && <p role="status" className="text-nova-muted">Loading AI settings…</p>}
      {error && <p role="alert" className="rounded-md border border-[#754848]/70 bg-[#573638]/30 px-2 py-1.5 text-[#f2caca]">{error}</p>}

      <label className="block space-y-1">
        <span className="text-nova-muted">Provider</span>
        <select
          value={draft.provider}
          onChange={(event) => setDraft((current) => ({ ...current, provider: event.target.value as "mock" | "ollama" }))}
          className="w-full rounded-md border border-nova-border bg-nova-surface2 px-2 py-1.5 text-nova-text focus:outline-none focus:ring-1 focus:ring-nova-accent/60"
        >
          <option value="mock">Mock · Local testing</option>
          <option value="ollama">Ollama · Local model</option>
        </select>
      </label>

      {draft.provider === "ollama" && (
        <>
          <div className={`rounded-md border px-2 py-1.5 ${settings?.ollama.available ? "border-nova-accent/30 text-nova-accent" : "border-[#754848]/70 text-[#f2caca]"}`} role="status">
            {settings?.ollama.available ? "Ollama connected" : settings ? "Ollama offline" : "Connection status unavailable"}
          </div>
          {settings?.ollama.error && <p className="text-nova-dim">{settings.ollama.error}</p>}
          <label className="block space-y-1">
            <span className="text-nova-muted">Installed model</span>
            <select
              value={draft.model ?? ""}
              disabled={!settings?.ollama.available || models.length === 0}
              onChange={(event) => setDraft((current) => ({ ...current, model: event.target.value || null }))}
              className="w-full min-w-0 rounded-md border border-nova-border bg-nova-surface2 px-2 py-1.5 text-nova-text focus:outline-none focus:ring-1 focus:ring-nova-accent/60 disabled:opacity-60"
            >
              <option value="">Select an installed model</option>
              {draft.model && !selectedModel && <option value={draft.model}>{draft.model} · not installed</option>}
              {models.map((model) => (
                <option key={model.name} value={model.name}>
                  {model.name}{model.loaded ? " · loaded" : ""}{modelDescription(model) ? ` · ${modelDescription(model)}` : ""}
                </option>
              ))}
            </select>
          </label>
          {settings?.ollama.available && models.length === 0 && <p className="text-nova-muted">No local models are installed. NOVA will not download models.</p>}
          {selectedModel && <p className="text-nova-dim">{selectedModel.loaded ? "Currently loaded in Ollama" : "Installed · not currently loaded"}</p>}

          <label className="block space-y-1">
            <span className="text-nova-muted">Temperature</span>
            <select
              value={draft.temperature === null ? "default" : draft.temperature.toFixed(1)}
              onChange={(event) => setDraft((current) => ({ ...current, temperature: event.target.value === "default" ? null : Number(event.target.value) }))}
              className="w-full rounded-md border border-nova-border bg-nova-surface2 px-2 py-1.5 text-nova-text focus:outline-none focus:ring-1 focus:ring-nova-accent/60"
            >
              <option value="default">Model default</option>
              {Array.from({ length: 11 }, (_, index) => (index / 10).toFixed(1)).map((temperature) => (
                <option key={temperature} value={temperature}>{temperature}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-nova-muted">Maximum output</span>
            <select
              value={draft.max_output_tokens ?? "default"}
              onChange={(event) => setDraft((current) => ({ ...current, max_output_tokens: event.target.value === "default" ? null : Number(event.target.value) as 128 | 256 | 512 | 1024 }))}
              className="w-full rounded-md border border-nova-border bg-nova-surface2 px-2 py-1.5 text-nova-text focus:outline-none focus:ring-1 focus:ring-nova-accent/60"
            >
              <option value="default">Model default</option>
              <option value={128}>128 tokens</option>
              <option value={256}>256 tokens</option>
              <option value={512}>512 tokens</option>
              <option value={1024}>1024 tokens</option>
            </select>
          </label>
        </>
      )}

      <button
        type="button"
        onClick={apply}
        disabled={!canApply}
        className="w-full rounded-md border border-nova-accent/40 bg-nova-accent/15 px-3 py-2 font-medium text-nova-accent hover:bg-nova-accent/25 disabled:cursor-not-allowed disabled:opacity-50"
      >{saving ? "Applying…" : "Apply settings"}</button>
      {modelNeedsRefresh && draft.provider === "ollama" && settings?.ollama.available && models.length > 0 && (
        <p className="text-nova-dim">Choose a model from the installed list before applying.</p>
      )}
    </section>
  );
}
