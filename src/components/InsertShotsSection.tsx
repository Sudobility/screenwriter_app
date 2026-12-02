import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@sudobility/components";
import type { ScriptEditorHost } from "@sudobility/writing_ui";
import { useModelTick } from "../util/use-model-tick";
import { useAiActions } from "../hooks/useAiActions";
import { insertShot, readSceneForShots, shotsForScene } from "../util/shots";
import { AiNotices } from "./AiNotices";
import { primary } from "./ai/shared";

/**
 * AI action: break scenes into shooting-script SHOTs. Scope is the current scene or the whole script. For each scene
 * the model proposes shots (where to insert each, a heading, a description and a camera note), which are inserted as
 * `shot`-role elements plus linked shot records. Scenes that already have shots are skipped in whole-script mode.
 */
export function InsertShotsSection({ host, scene, onJumpTo }: {
  host: ScriptEditorHost;
  scene: { id: string; heading: string } | null;
  onJumpTo?(sceneId: string): void;
}) {
  useModelTick(host);
  const ai = useAiActions();
  const [scope, setScope] = useState<"scene" | "script">("scene");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Propose + insert shots for one scene. Returns how many shots were inserted. */
  const shotsForOne = async (sceneId: string): Promise<number> => {
    const read = readSceneForShots(host, sceneId);
    if (!read || read.elements.length === 0) return 0;
    const res = await ai.run(client => client.insertShots({ scene: { heading: read.heading || undefined, elements: read.elements } }));
    if (!res) return 0;
    let inserted = 0;
    // Insert in afterLine order; each anchor is a stable existing element id (or null = scene top), so order holds.
    for (const shot of [...res.result.shots].sort((a, b) => a.afterLine - b.afterLine)) {
      const afterElementId = shot.afterLine >= 1 && shot.afterLine <= read.elementIds.length ? read.elementIds[shot.afterLine - 1]! : null;
      const id = insertShot(host, sceneId, afterElementId, { label: shot.label, description: shot.description, camera: shot.camera });
      if (id) inserted++;
    }
    return inserted;
  };

  const run = async () => {
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      if (scope === "scene") {
        if (!scene) return;
        const n = await shotsForOne(scene.id);
        setResult(n > 0 ? `Inserted ${n} shot${n === 1 ? "" : "s"}.` : "No shots were inserted.");
        if (n > 0) onJumpTo?.(scene.id);
      } else {
        const scenes = host.model.scenes();
        const targets = scenes.filter(s => shotsForScene(host, String(s.id)).length === 0).map(s => String(s.id));
        setProgress({ done: 0, total: targets.length });
        let total = 0;
        for (let i = 0; i < targets.length; i++) {
          total += await shotsForOne(targets[i]!);
          setProgress({ done: i + 1, total: targets.length });
          if (!ai.available) break;
        }
        setResult(`Inserted ${total} shot${total === 1 ? "" : "s"} across ${targets.length} scene${targets.length === 1 ? "" : "s"} without shots.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not insert shots.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const working = busy || ai.busy;
  const existing = scene ? shotsForScene(host, scene.id).length : 0;

  return (
    <section className="space-y-2" data-testid="ai-insert-shots-section">
      <h3 className="text-xs font-semibold uppercase text-neutral-500">Break scene into shots</h3>
      <p className="text-xs text-neutral-600">Insert shooting-script SHOT headings — the camera setups that cover the action — which you can then storyboard.</p>
      <label className="flex flex-col text-xs text-neutral-500 gap-1">
        What to break down
        <Select value={scope} onValueChange={v => setScope(v as "scene" | "script")} disabled={working}>
          <SelectTrigger aria-label="What to break down" data-testid="ai-insert-shots-scope" className="w-full bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="scene" disabled={!scene} data-testid="ai-insert-shots-scope-scene">Current scene</SelectItem>
            <SelectItem value="script">Every scene without shots</SelectItem>
          </SelectContent>
        </Select>
      </label>
      {scope === "scene" && (
        <p className="text-sm">
          Scene: {scene ? <strong>{scene.heading || "(untitled scene)"}</strong> : <span className="text-neutral-500">(click in the script to choose a scene)</span>}
          {scene && existing > 0 && <span className="text-xs text-neutral-500"> — already has {existing} shot{existing === 1 ? "" : "s"}; more will be added.</span>}
        </p>
      )}
      <button className={primary} disabled={working || !ai.available || (scope === "scene" && !scene)} onClick={() => void run()} data-testid="ai-insert-shots-run">
        {working ? "Working…" : scope === "scene" ? "Break this scene into shots" : "Add shots across the script"}
      </button>
      {progress && <p className="text-xs text-neutral-500" data-testid="ai-insert-shots-progress">{progress.done} / {progress.total} scenes…</p>}
      {result && <p className="text-xs text-green-700" data-testid="ai-insert-shots-result">{result}</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <AiNotices ai={ai} showCredits showTestBanner={false} />
    </section>
  );
}
