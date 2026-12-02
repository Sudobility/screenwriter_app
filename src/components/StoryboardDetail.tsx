import { useEffect, useState } from "react";
import { TrashIcon } from "@heroicons/react/24/outline";
import { useScreenwriter } from "@sudobility/screenwriter_lib";
import type { ScriptEditorHost } from "@sudobility/writing_ui";
import { useModelTick } from "../util/use-model-tick";
import { deleteStoryboardImage, getShotStoryboard, removeStoryboard } from "../util/storyboards";
import { shotsForScene } from "../util/shots";

/**
 * One scene's storyboards, grouped by SHOT. Each shot that has a storyboard shows its line-art frames with per-frame
 * and per-shot delete. Storyboards are generated from the script (the AI "Generate storyboard" action or the script
 * toolbar), never authored here. Keyed by scene id so the sidebar/editor wiring stays scene-based, but the content is
 * per shot (storyboards hang off shots).
 */
export function StoryboardDetail({ host, documentId, sceneId, onDeleted, onJumpTo }: {
  host: ScriptEditorHost;
  documentId: string;
  projectId: string;
  sceneId: string;
  onDeleted?(): void;
  onJumpTo?(sceneId: string): void;
}) {
  useModelTick(host);
  const sw = useScreenwriter();
  const scene = host.model.scenes().find(item => String(item.id) === sceneId);
  const shots = shotsForScene(host, sceneId);
  const boarded = shots.filter(s => (getShotStoryboard(host, s.id)?.images.length ?? 0) > 0);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");

  // All (shotId, imageId) pairs across the scene's boarded shots, as a stable key for the fetch effect.
  const pairs = boarded.flatMap(s => (getShotStoryboard(host, s.id)?.images ?? []).map(img => ({ shotId: s.id, imageId: img.id })));
  const pairsKey = pairs.map(p => `${p.shotId}:${p.imageId}`).join(",");

  useEffect(() => {
    let active = true;
    const made: string[] = [];
    void (async () => {
      const entries = await Promise.all(
        pairs.map(async ({ shotId, imageId }) => {
          const bytes = await sw.createProductionImages(documentId, "storyboard", shotId).image(imageId).catch(() => null);
          if (!bytes) return null;
          const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
          made.push(url);
          return [imageId, url] as const;
        }),
      );
      if (active) setUrls(Object.fromEntries(entries.filter((e): e is readonly [string, string] => !!e)));
      else made.forEach(URL.revokeObjectURL);
    })().catch(() => undefined);
    return () => {
      active = false;
      made.forEach(URL.revokeObjectURL);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sw, documentId, sceneId, pairsKey]);

  if (!scene) return <div className="p-6">Scene no longer exists.</div>;

  const header = (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="text-xl font-semibold" data-testid="storyboard-title">Storyboards</h2>
        {onJumpTo ? (
          <button type="button" className="text-sm text-neutral-500 underline hover:text-neutral-800" data-testid="storyboard-goto-scene" title="Go to this scene in the script" onClick={() => onJumpTo(sceneId)}>
            {scene.headingText || "Untitled scene"}
          </button>
        ) : (
          <p className="text-sm text-neutral-500">{scene.headingText || "Untitled scene"}</p>
        )}
      </div>
    </div>
  );

  if (boarded.length === 0) {
    return (
      <div className="h-full overflow-y-auto p-6" data-testid="storyboard-detail" data-scene-id={sceneId}>
        <div className="mx-auto max-w-5xl space-y-3">
          {header}
          <p className="text-sm text-neutral-600">
            {shots.length === 0
              ? "This scene has no shots yet. Break it into SHOTs first (the AI “Break scene into shots” action or the script toolbar), then generate storyboards per shot."
              : "No storyboards for this scene's shots yet. Generate them from the AI “Generate storyboard” action or the script toolbar."}
          </p>
        </div>
      </div>
    );
  }

  const removeShotBoard = async (shotId: string) => {
    setDeleting(`shot:${shotId}`);
    setError("");
    try {
      await removeStoryboard(sw, host, documentId, shotId);
      if (storyboardCount(host, sceneId) === 0) onDeleted?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the storyboard.");
    } finally {
      setDeleting(null);
    }
  };

  const removeOne = async (shotId: string, imageId: string) => {
    setDeleting(imageId);
    setError("");
    try {
      await deleteStoryboardImage(sw, host, documentId, shotId, imageId);
      if (storyboardCount(host, sceneId) === 0) onDeleted?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete that frame.");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6" data-testid="storyboard-detail" data-scene-id={sceneId}>
      <div className="mx-auto max-w-5xl space-y-6">
        {header}
        {boarded.map(shot => {
          const storyboard = getShotStoryboard(host, shot.id);
          if (!storyboard) return null;
          return (
            <section key={shot.id} className="space-y-3" data-testid="storyboard-shot" data-shot-id={shot.id}>
              <div className="flex items-center gap-3 border-b border-neutral-200 pb-1">
                <h3 className="min-w-0 flex-1 text-sm font-semibold text-neutral-800">
                  SHOT {shot.number}{shot.label ? ` — ${shot.label}` : ""}
                </h3>
                <button
                  type="button"
                  data-testid="storyboard-delete-shot"
                  disabled={!!deleting}
                  onClick={() => void removeShotBoard(shot.id)}
                  className="shrink-0 rounded border border-red-300 px-2 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
                >
                  {deleting === `shot:${shot.id}` ? "Deleting…" : "Delete"}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {storyboard.images.map(image => (
                  <figure key={image.id} className="relative rounded border border-neutral-200 p-2" data-testid="storyboard-frame" data-image-id={image.id}>
                    <button
                      type="button"
                      className="absolute right-3 top-3 z-10 rounded-full border border-neutral-300 bg-white/90 p-1 text-neutral-500 shadow-sm hover:text-red-600 disabled:opacity-40"
                      title="Delete this frame"
                      aria-label="Delete this frame"
                      data-testid="storyboard-frame-delete"
                      disabled={!!deleting}
                      onClick={() => void removeOne(shot.id, image.id)}
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                    {urls[image.id] ? (
                      <img src={urls[image.id]} alt={image.description} className={`w-full rounded bg-white ${deleting === image.id ? "opacity-40" : ""}`} />
                    ) : (
                      <div className="flex aspect-video items-center justify-center rounded bg-neutral-50 text-xs text-neutral-400">
                        {deleting === image.id ? "Deleting…" : "Loading…"}
                      </div>
                    )}
                    <figcaption className="mt-2 text-xs text-neutral-600">{image.description}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          );
        })}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </div>
  );
}

function storyboardCount(host: ScriptEditorHost, sceneId: string): number {
  return shotsForScene(host, sceneId).filter(s => (getShotStoryboard(host, s.id)?.images.length ?? 0) > 0).length;
}
