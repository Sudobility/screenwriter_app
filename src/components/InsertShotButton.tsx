import { FilmIcon } from "@heroicons/react/24/outline";
import { useEditorSelection, type ScriptEditorHost } from "@sudobility/writing_ui";
import { useModelTick } from "../util/use-model-tick";
import { insertShot, shotStyleId } from "../util/shots";
import { IconButton } from "./shell/IconButton";

/**
 * Script-toolbar action: insert a SHOT heading at the caret. Adds a `shot`-role element (empty, for the writer to
 * type the heading) plus a linked shot record, so the shot can be storyboarded. Disabled if the caret is not in a
 * scene or the template has no shot style.
 */
export function InsertShotButton({ host }: { host: ScriptEditorHost }) {
  useModelTick(host);
  const selection = useEditorSelection(host);
  const caretId = selection?.head.elementId ? String(selection.head.elementId) : null;
  const scene = caretId ? host.model.sceneOf(caretId as never) : null;
  const canInsert = !!scene && !!caretId && !!shotStyleId(host);

  const insert = () => {
    if (!scene || !caretId) return;
    // Insert after the caret line (or after the heading if the caret is on the heading itself).
    const after = caretId === String(scene.id) ? String(scene.id) : caretId;
    insertShot(host, String(scene.id), after, { label: "" });
  };

  return (
    <IconButton
      icon={FilmIcon}
      label="Insert a SHOT heading at the caret"
      disabled={!canInsert}
      testId="insert-shot"
      onMouseDown={e => e.preventDefault()}
      onClick={insert}
    />
  );
}
