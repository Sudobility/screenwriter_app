import { useState } from "react";
import { Squares2X2Icon } from "@heroicons/react/24/outline";
import { FormModal } from "@sudobility/components";
import { useScreenwriter } from "@sudobility/screenwriter_lib";
import { useEditorSelection, type ScriptEditorHost } from "@sudobility/writing_ui";
import { useModelTick } from "../util/use-model-tick";
import { useAiActions } from "../hooks/useAiActions";
import { applyShotStoryboard, type StoryboardScene } from "../util/storyboards";
import { readSceneForShots, shotsForScene, cameraNote } from "../util/shots";
import { AiNotices } from "./AiNotices";
import { IconButton } from "./shell/IconButton";

/**
 * Script-toolbar action: generate line-art storyboards for every SHOT in the scene at the caret. The scene must have
 * shots first (break it into shots with the AI action or the toolbar); the dialog says so when it has none. Generating
 * replaces each shot's existing storyboard.
 */
export function GenerateStoryboardButton({ host, documentId, onGenerated }: {
  host: ScriptEditorHost;
  documentId: string;
  onGenerated?(sceneId: string): void;
}) {
  useModelTick(host);
  const sw = useScreenwriter();
  const ai = useAiActions();
  const selection = useEditorSelection(host);
  const scene = selection?.head.elementId ? host.model.sceneOf(selection.head.elementId as never) : null;
  const sceneId = scene ? String(scene.id) : null;
  const [open, setOpen] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const shots = sceneId ? shotsForScene(host, sceneId) : [];

  const run = async () => {
    if (!sceneId) return;
    const read = readSceneForShots(host, sceneId);
    if (!read) return;
    setBusy(true);
    try {
      const ctx: StoryboardScene = { heading: read.heading || undefined, elements: read.elements };
      const trimmed = instructions.trim() || undefined;
      for (const shot of shots) {
        const res = await ai.run(client =>
          client.storyboardFromShot({
            shot: { label: shot.label || undefined, description: shot.description || shot.label || "the shot", camera: cameraNote(shot.camera) || undefined },
            scene: { heading: ctx.heading, elements: ctx.elements },
            ...(trimmed ? { instructions: trimmed } : {}),
          }),
        );
        if (!res) return; // consent needed or an error surfaced by AiNotices
        await applyShotStoryboard(sw, host, documentId, shot.id, shot.label || `Shot ${shot.number}`, res.result, ctx, trimmed);
      }
      setOpen(false);
      setInstructions("");
      onGenerated?.(sceneId);
    } finally {
      setBusy(false);
    }
  };

  const working = busy || ai.busy;
  return (
    <>
      <IconButton
        icon={Squares2X2Icon}
        label="Generate storyboards for this scene's shots"
        disabled={!sceneId}
        testId="generate-storyboard"
        onMouseDown={e => e.preventDefault()}
        onClick={() => setOpen(true)}
      />
      <FormModal open={open} title="Generate storyboards" onClose={() => !working && setOpen(false)} actions={[]}>
        <div className="space-y-3">
          <p className="text-sm">
            Scene: <strong>{scene?.headingText || "(untitled scene)"}</strong>
          </p>
          {shots.length === 0 ? (
            <p className="text-sm text-amber-700" data-testid="generate-storyboard-needs-shots">
              This scene has no shots yet. Break it into SHOTs first (the “Break scene into shots” AI action), then storyboard them.
            </p>
          ) : (
            <>
              <p className="text-sm text-neutral-600">{shots.length} shot{shots.length === 1 ? "" : "s"} will be boarded (each shot's existing storyboard is replaced).</p>
              <label className="block text-sm">
                Additional instructions (optional)
                <textarea
                  className="mt-1 block w-full rounded border border-neutral-300 p-2 text-sm"
                  rows={3}
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  placeholder="Mood, framing notes, what to emphasise…"
                  data-testid="generate-storyboard-instructions"
                />
              </label>
            </>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              className="rounded bg-neutral-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
              disabled={working || !sceneId || shots.length === 0 || !ai.available}
              onClick={() => void run()}
              data-testid="generate-storyboard-run"
            >
              {working ? "Generating…" : "Generate storyboards"}
            </button>
          </div>
          <AiNotices ai={ai} showTestBanner={false} />
        </div>
      </FormModal>
    </>
  );
}
