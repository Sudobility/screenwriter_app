import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@sudobility/components";
import type { ScriptEditorHost } from "@sudobility/writing_ui";
import { useModelTick } from "../util/use-model-tick";
import { useAiActions } from "../hooks/useAiActions";
import { beatsList, setSceneBeat } from "../util/beats";
import { readScene } from "../util/ai-script";
import { AiNotices } from "./AiNotices";
import { primary } from "./ai/shared";

/**
 * AI action: assign scenes to beats. The writer picks scope (the current scene, or the whole script); the model is
 * given the scene(s) and the beat list and returns, per scene, the best beat (by number), which is written with
 * `scene.setBeat`. Needs beats to exist (created on the Beats page) and the script to have scenes.
 */
export function AssignBeatSection({ host, scene }: { host: ScriptEditorHost; scene: { id: string; heading: string } | null }) {
  useModelTick(host);
  const ai = useAiActions();
  const [scope, setScope] = useState<"scene" | "script">("scene");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const beats = beatsList(host);
  const beatPayload = beats.map(b => ({ title: b.title || "(untitled beat)", body: b.body || undefined }));

  const assignOne = async (sceneId: string): Promise<boolean> => {
    const read = readScene(host, sceneId);
    if (!read || read.elements.length === 0) return false;
    const res = await ai.run(client => client.assignSceneBeat({ scene: { heading: read.heading || undefined, elements: read.elements }, beats: beatPayload }));
    if (!res) return false; // consent/credits handled by AiNotices
    const n = res.result.beatNumber;
    if (n >= 1 && n <= beats.length) setSceneBeat(host, sceneId, beats[n - 1]!.id);
    return true;
  };

  const run = async () => {
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      if (scope === "scene") {
        if (!scene) return;
        const ok = await assignOne(scene.id);
        if (ok) {
          const b = host.model.scene(scene.id as never)?.beatId;
          const match = b ? beats.find(x => x.id === String(b)) : null;
          setResult(match ? `Assigned to “${match.title}”.` : "No beat fit this scene.");
        }
      } else {
        const scenes = host.model.scenes().map(s => String(s.id));
        setProgress({ done: 0, total: scenes.length });
        let assigned = 0;
        for (let i = 0; i < scenes.length; i++) {
          const ok = await assignOne(scenes[i]!);
          if (ok) assigned++;
          setProgress({ done: i + 1, total: scenes.length });
          if (!ai.available) break;
        }
        setResult(`Assigned ${assigned} of ${scenes.length} scenes to beats.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not assign beats.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const working = busy || ai.busy;

  return (
    <section className="space-y-2" data-testid="ai-assign-beat-section">
      <h3 className="text-xs font-semibold uppercase text-neutral-500">Assign scenes to beats</h3>
      <p className="text-xs text-neutral-600">Let the AI assign each scene to the beat it best serves. A scene belongs to one beat.</p>
      {beats.length === 0 ? (
        <p className="rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800" data-testid="ai-assign-beat-no-beats">
          No beats yet. Open the Beats page (the beat icon in the editor toolbar) and add beats first, from a template or your own.
        </p>
      ) : (
        <>
          <p className="text-xs text-neutral-500">{beats.length} beat{beats.length === 1 ? "" : "s"} available.</p>
          <label className="flex flex-col text-xs text-neutral-500 gap-1">
            What to assign
            <Select value={scope} onValueChange={v => setScope(v as "scene" | "script")} disabled={working}>
              <SelectTrigger aria-label="What to assign" data-testid="ai-assign-beat-scope" className="w-full bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="scene" disabled={!scene} data-testid="ai-assign-beat-scope-scene">Current scene</SelectItem>
                <SelectItem value="script">Every scene in the script</SelectItem>
              </SelectContent>
            </Select>
          </label>
          {scope === "scene" && (
            <p className="text-sm">
              Scene: {scene ? <strong>{scene.heading || "(untitled scene)"}</strong> : <span className="text-neutral-500">(click in the script to choose a scene)</span>}
            </p>
          )}
          <button className={primary} disabled={working || !ai.available || (scope === "scene" && !scene)} onClick={() => void run()} data-testid="ai-assign-beat-run">
            {working ? "Assigning…" : scope === "scene" ? "Assign this scene" : "Assign all scenes"}
          </button>
          {progress && <p className="text-xs text-neutral-500" data-testid="ai-assign-beat-progress">{progress.done} / {progress.total} scenes…</p>}
          {result && <p className="text-xs text-green-700" data-testid="ai-assign-beat-result">{result}</p>}
        </>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <AiNotices ai={ai} showCredits showTestBanner={false} />
    </section>
  );
}
