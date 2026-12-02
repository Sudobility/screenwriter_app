import { useEffect, useState } from "react";
import { useScreenwriter } from "@sudobility/screenwriter_lib";
import type { ScriptEditorHost } from "@sudobility/writing_ui";
import { useModelTick } from "../util/use-model-tick";
import { useAiActions } from "../hooks/useAiActions";
import { applyShotStoryboard, getShotStoryboard, type StoryboardScene } from "../util/storyboards";
import { readSceneForShots, shotsForScene, cameraNote, type ShotView } from "../util/shots";
import { AiNotices } from "./AiNotices";
import { primary, btn } from "./ai/shared";

type ShotStatus = "idle" | "busy" | "done" | "error";

/**
 * The AI "Generate storyboard" options screen. Storyboards are now per SHOT: the scene must have shots first (use
 * "Break scene into shots" or the script toolbar). For each shot the AI proposes line-art frames (one per fixed
 * camera, more when the camera moves) and draws them; frames REPLACE any existing storyboard for that shot.
 */
export function StoryboardSection({ host, documentId, scene, onView }: {
  host: ScriptEditorHost;
  documentId: string;
  scene: { id: string; heading: string } | null;
  onView?(sceneId: string): void;
}) {
  useModelTick(host);
  const sw = useScreenwriter();
  const ai = useAiActions();
  const [instructions, setInstructions] = useState("");
  const [status, setStatus] = useState<Record<string, ShotStatus>>({});
  const [error, setError] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);

  const sceneId = scene?.id ?? null;
  const shots = sceneId ? shotsForScene(host, sceneId) : [];

  useEffect(() => {
    setStatus({});
    setError(null);
  }, [sceneId]);

  const anyBusy = ai.busy || runningAll || Object.values(status).some(s => s === "busy");

  const boardShot = async (shot: ShotView, sceneCtx: StoryboardScene): Promise<boolean> => {
    setStatus(cur => ({ ...cur, [shot.id]: "busy" }));
    try {
      const trimmed = instructions.trim() || undefined;
      const res = await ai.run(client =>
        client.storyboardFromShot({
          shot: { label: shot.label || undefined, description: shot.description || shot.label || "the shot", camera: cameraNote(shot.camera) || undefined },
          scene: { heading: sceneCtx.heading, elements: sceneCtx.elements },
          ...(trimmed ? { instructions: trimmed } : {}),
        }),
      );
      if (!res) {
        setStatus(cur => ({ ...cur, [shot.id]: "idle" }));
        return false; // consent needed, or an error surfaced by AiNotices
      }
      await applyShotStoryboard(sw, host, documentId, shot.id, shot.label || `Shot ${shot.number}`, res.result, sceneCtx, instructions.trim() || undefined);
      setStatus(cur => ({ ...cur, [shot.id]: "done" }));
      return true;
    } catch (e) {
      setStatus(cur => ({ ...cur, [shot.id]: "error" }));
      setError(e instanceof Error ? e.message : "Could not generate that shot's storyboard.");
      return false;
    }
  };

  const sceneContext = (): StoryboardScene | null => {
    if (!sceneId) return null;
    const read = readSceneForShots(host, sceneId);
    return read ? { heading: read.heading || undefined, elements: read.elements } : null;
  };

  const generateOne = async (shot: ShotView) => {
    const ctx = sceneContext();
    if (!ctx) return;
    setError(null);
    await boardShot(shot, ctx);
  };

  const generateAll = async () => {
    const ctx = sceneContext();
    if (!ctx) return;
    setError(null);
    setRunningAll(true);
    try {
      for (const shot of shots) {
        if (status[shot.id] === "done") continue;
        const ok = await boardShot(shot, ctx);
        if (!ok && !ai.available) break; // stop on a hard stop (consent/unavailable)
      }
    } finally {
      setRunningAll(false);
    }
  };

  const doneCount = Object.values(status).filter(s => s === "done").length;
  const canView = !!onView && sceneId && (doneCount > 0 || shots.some(s => (getShotStoryboard(host, s.id)?.images.length ?? 0) > 0));

  return (
    <section className="space-y-3" data-testid="ai-storyboard-section">
      <h3 className="text-xs font-semibold uppercase text-neutral-500">Generate storyboard</h3>
      <p className="text-xs text-neutral-600">
        Draw line-art storyboard frames for the current scene's shots. Each shot gets at least one frame, more when its camera moves.
      </p>
      <p className="text-sm" data-testid="ai-storyboard-scope">
        Scene: {scene ? <strong>{scene.heading || "(untitled scene)"}</strong> : <span className="text-neutral-500">(click in the script to choose a scene)</span>}
      </p>

      {scene && shots.length === 0 && (
        <p className="rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800" data-testid="ai-storyboard-needs-shots">
          This scene has no shots yet. Break it into SHOTs first with the “Break scene into shots” action, then come back to storyboard them.
        </p>
      )}

      {shots.length > 0 && (
        <>
          <label className="flex flex-col gap-1 text-xs text-neutral-500">
            Additional instructions (optional)
            <textarea
              className="rounded border border-neutral-300 p-2 text-sm text-neutral-800"
              rows={2}
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              placeholder="Mood, framing notes, what to emphasise…"
              data-testid="ai-storyboard-instructions"
              disabled={anyBusy}
            />
          </label>

          <ul className="space-y-2" data-testid="ai-storyboard-shots">
            {shots.map(shot => {
              const st = status[shot.id] ?? "idle";
              const existing = getShotStoryboard(host, shot.id)?.images.length ?? 0;
              return (
                <li key={shot.id} className="rounded border border-neutral-200 bg-white p-2 space-y-1" data-testid="ai-storyboard-shot" data-status={st}>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold uppercase text-neutral-400">Shot {shot.number}</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-neutral-700">{shot.label || shot.description || "(shot)"}</span>
                    {existing > 0 && st !== "done" && <span className="text-[10px] text-neutral-400">{existing} frame{existing === 1 ? "" : "s"}</span>}
                    {st === "done" && <span className="text-[10px] font-medium text-green-700" data-testid="ai-storyboard-shot-done">drawn ✓</span>}
                    {st === "error" && <span className="text-[10px] font-medium text-red-700">failed</span>}
                    <button className={btn} disabled={anyBusy || !ai.available} onClick={() => void generateOne(shot)} data-testid="ai-storyboard-shot-generate">
                      {st === "busy" ? "…" : existing > 0 || st === "done" ? "Again" : "Generate"}
                    </button>
                  </div>
                  {cameraNote(shot.camera) && <p className="text-[10px] text-neutral-400">camera: {cameraNote(shot.camera)}</p>}
                </li>
              );
            })}
          </ul>

          <button className={primary} disabled={anyBusy || !ai.available} onClick={() => void generateAll()} data-testid="ai-storyboard-generate-all">
            {runningAll ? "Generating…" : doneCount > 0 ? "Generate remaining" : "Generate all shots"}
          </button>
        </>
      )}

      {canView && (
        <p className="text-xs text-green-700" data-testid="ai-storyboard-done">
          {doneCount > 0 ? `Boarded ${doneCount} shot${doneCount === 1 ? "" : "s"}. ` : ""}
          <button type="button" className="font-medium underline hover:text-green-900" data-testid="ai-storyboard-view" onClick={() => onView?.(sceneId!)}>
            View storyboards
          </button>
        </p>
      )}
      {error && <p role="alert" className="text-xs text-red-700" data-testid="ai-storyboard-error">{error}</p>}
      <AiNotices ai={ai} showCredits showTestBanner={false} />
    </section>
  );
}
