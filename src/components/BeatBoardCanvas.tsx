import { useEffect, useRef, useState } from "react";
import { ChevronRightIcon, PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import type { ScriptEditorHost } from "@sudobility/writing_ui";
import { useModelTick } from "../util/use-model-tick";
import { beatLinks, beatsList, createBeat, linkBeats, unlinkBeat, updateBeat } from "../util/beats";

/**
 * The beats flowchart board: draggable beat nodes positioned by each beat's `board` geometry, with `beatLinks`
 * drawn as curved arrows between them to show dependencies. Each node has two connectors: a RIGHT port (leads
 * OUT) and a LEFT port (leads IN). Drag from a beat's right port to another beat's left port (or anywhere on it)
 * to create a dependency arrow from the first to the second; the underlying `beat.link` command de-dupes, so the
 * same from→to never doubles up. Click an arrow to SELECT it, then press Delete/Backspace or the toolbar trash
 * button to remove it. Drag a node body to move it; click it (without dragging) to edit its title/description
 * inline. The toolbar "+" adds a beat. The beat LIST (reorder / remove, scene assignment) lives in the editor
 * sidebar's Beats rail.
 */
const NODE_W = 184;
const NODE_H = 96;
const PORT = 14; // connector hit size
const CLICK_SLOP = 5; // px of movement below which a node pointer-up counts as a click, not a drag

/** A cubic-bezier path from the out port (a) to the in port (b): leaves to the right, arrives from the left. */
function linkPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
  return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
}

export function BeatBoardCanvas({ host }: { host: ScriptEditorHost }) {
  useModelTick(host);
  const beats = beatsList(host);
  const links = beatLinks(host);
  const rootRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  // A node reposition drag, OR a link drag started from a node's right (out) port.
  const dragRef = useRef<{ id: string; dx: number; dy: number; startX: number; startY: number } | null>(null);
  const [linkDrag, setLinkDrag] = useState<{ from: string; x: number; y: number } | null>(null);
  const [hoverTarget, setHoverTarget] = useState<string | null>(null);
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [editingBeat, setEditingBeat] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{ title: string; body: string } | null>(null);

  // Keep the selection valid: if the selected link vanished (e.g. a beat was deleted), drop it.
  useEffect(() => {
    if (selectedLink && !links.some(l => l.id === selectedLink)) setSelectedLink(null);
  }, [links, selectedLink]);

  // Lay out beats without stored geometry in a grid, so a fresh sheet still shows a usable board.
  const positioned = beats.map((b, i) => ({
    beat: b,
    x: b.board?.x ?? 40 + (i % 4) * (NODE_W + 70),
    y: b.board?.y ?? 40 + Math.floor(i / 4) * (NODE_H + 70),
  }));
  const posById = new Map(positioned.map(p => [p.beat.id, p]));

  /** Cursor position in the inner board's coordinate space (accounts for scroll). */
  const toBoard = (e: React.PointerEvent): { x: number; y: number } => {
    const r = boardRef.current?.getBoundingClientRect();
    return r ? { x: e.clientX - r.left, y: e.clientY - r.top } : { x: 0, y: 0 };
  };
  const outPort = (id: string) => {
    const p = posById.get(id);
    return p ? { x: p.x + NODE_W, y: p.y + NODE_H / 2 } : { x: 0, y: 0 };
  };
  const inPort = (id: string) => {
    const p = posById.get(id);
    return p ? { x: p.x, y: p.y + NODE_H / 2 } : { x: 0, y: 0 };
  };
  /** The beat whose box contains a board-space point (for link drop / hover), excluding `exclude`. */
  const findBeatAt = (pt: { x: number; y: number }, exclude: string): string | null => {
    for (const p of positioned) {
      if (p.beat.id === exclude) continue;
      if (pt.x >= p.x && pt.x <= p.x + NODE_W && pt.y >= p.y && pt.y <= p.y + NODE_H) return p.beat.id;
    }
    return null;
  };

  const removeSelected = () => {
    if (selectedLink) {
      unlinkBeat(host, selectedLink);
      setSelectedLink(null);
    }
  };

  const openEditor = (beatId: string) => {
    const b = beatsList(host).find(x => x.id === beatId);
    setEditingBeat(beatId);
    setEditDraft({ title: b?.title ?? "", body: b?.body ?? "" });
  };
  const commitEditor = () => {
    if (editingBeat && editDraft) updateBeat(host, editingBeat, { title: editDraft.title, body: editDraft.body });
    setEditingBeat(null);
    setEditDraft(null);
  };
  const cancelEditor = () => {
    setEditingBeat(null);
    setEditDraft(null);
  };

  const onAddBeat = () => {
    const before = new Set(beatsList(host).map(b => b.id));
    createBeat(host, { title: "New beat" });
    const added = beatsList(host).find(b => !before.has(b.id));
    if (added) openEditor(added.id);
  };

  // --- node reposition ---
  const onNodePointerDown = (e: React.PointerEvent, id: string, x: number, y: number) => {
    if (editingBeat === id) return; // let the inline inputs handle the pointer
    if (editingBeat && editingBeat !== id) commitEditor(); // clicking another node commits the open editor
    setSelectedLink(null); // clicking a node clears any link selection
    rootRef.current?.setPointerCapture(e.pointerId); // capture on the root so move/up always land here
    dragRef.current = { id, dx: e.clientX - x, dy: e.clientY - y, startX: e.clientX, startY: e.clientY };
  };
  // --- link drag from the right (out) port ---
  const onOutPointerDown = (e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    setSelectedLink(null);
    rootRef.current?.setPointerCapture(e.pointerId); // capture on the root so move/up always land here
    setLinkDrag({ from: id, ...toBoard(e) });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (d) {
      const p = posById.get(d.id);
      if (!p) return;
      p.x = e.clientX - d.dx;
      p.y = e.clientY - d.dy;
      const el = document.querySelector<HTMLElement>(`[data-node="${d.id}"]`);
      if (el) {
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y}px`;
      }
      return;
    }
    if (linkDrag) {
      const pt = toBoard(e);
      setLinkDrag({ ...linkDrag, x: pt.x, y: pt.y });
      setHoverTarget(findBeatAt(pt, linkDrag.from));
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (d) {
      dragRef.current = null;
      const moved = Math.abs(e.clientX - d.startX) + Math.abs(e.clientY - d.startY);
      if (moved < CLICK_SLOP) {
        openEditor(d.id); // a click (not a drag) → edit the beat inline
      } else {
        const p = posById.get(d.id);
        if (p) updateBeat(host, d.id, { board: { x: Math.round(p.x), y: Math.round(p.y), w: NODE_W, h: NODE_H, z: 1 } });
      }
      return;
    }
    if (linkDrag) {
      const to = findBeatAt(toBoard(e), linkDrag.from);
      if (to) linkBeats(host, linkDrag.from, to); // beat.link de-dupes from→to
      setLinkDrag(null);
      setHoverTarget(null);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (editingBeat) return; // typing in the editor must not trigger board shortcuts
    if ((e.key === "Delete" || e.key === "Backspace") && selectedLink) {
      e.preventDefault();
      removeSelected();
    } else if (e.key === "Escape") {
      setSelectedLink(null);
    }
  };

  if (beats.length === 0) {
    return (
      <div className="flex h-full flex-col" data-testid="beats-board">
        <div className="flex items-center justify-end border-b border-neutral-200 bg-neutral-50 px-4 py-1.5">
          <button
            type="button"
            data-testid="beats-add-board"
            onClick={onAddBeat}
            className="flex items-center gap-1 rounded border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-100"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Add beat
          </button>
        </div>
        <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-neutral-500">
          <div className="max-w-md space-y-2">
            <p>No beats yet.</p>
            <p>Add a beat here (or start from a template in the Beats list on the left), then arrange them and drag from a beat’s right connector to another’s left to show dependencies.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      className="relative h-full overflow-auto bg-neutral-50 outline-none"
      data-testid="beats-board"
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onKeyDown={onKeyDown}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50/95 px-4 py-1.5 text-xs text-neutral-500">
        <span>
          Drag a beat’s <span className="font-medium">right ›</span> onto another beat to add a dependency. Click a beat to edit it; click an arrow then press Delete to remove it.
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-testid="beats-add-board"
            onClick={onAddBeat}
            title="Add a new beat"
            className="flex items-center gap-1 rounded border border-neutral-300 bg-white px-2 py-1 text-neutral-700 hover:bg-neutral-100"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Beat
          </button>
          <button
            type="button"
            data-testid="beat-link-delete"
            onClick={removeSelected}
            disabled={!selectedLink}
            title={selectedLink ? "Delete the selected dependency (Delete)" : "Select a dependency arrow first"}
            className="flex items-center gap-1 rounded border border-neutral-300 bg-white px-2 py-1 text-neutral-700 enabled:hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <TrashIcon className="h-3.5 w-3.5" />
            Delete link
          </button>
        </div>
      </div>
      <div
        ref={boardRef}
        className="relative"
        style={{ width: 2200, height: 1500 }}
        onPointerDown={e => {
          if (e.target === e.currentTarget) {
            setSelectedLink(null); // click bare canvas → deselect
            if (editingBeat) commitEditor();
          }
        }}
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          <defs>
            <marker id="beat-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="#6b7280" />
            </marker>
            <marker id="beat-arrow-sel" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
              <path d="M0,0 L9,4.5 L0,9 Z" fill="#2563eb" />
            </marker>
          </defs>
          {links.map(l => {
            const a = outPort(l.from);
            const b = inPort(l.to);
            const d = linkPath(a, b);
            const selected = selectedLink === l.id;
            return (
              <g key={l.id}>
                {/* wide invisible hit path so the thin curve is easy to click */}
                <path
                  data-testid="beat-link-hit"
                  data-link-id={l.id}
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="pointer-events-auto cursor-pointer"
                  onPointerDown={e => e.stopPropagation()}
                  onClick={e => {
                    e.stopPropagation();
                    setSelectedLink(l.id);
                    rootRef.current?.focus();
                  }}
                >
                  <title>Click to select, then press Delete to remove this dependency</title>
                </path>
                <path
                  data-testid="beat-link"
                  data-link-id={l.id}
                  d={d}
                  fill="none"
                  stroke={selected ? "#2563eb" : "#6b7280"}
                  strokeWidth={selected ? 2.5 : 1.5}
                  strokeDasharray={l.style === "dashed" ? "5,4" : undefined}
                  markerEnd={l.style === "line" ? undefined : selected ? "url(#beat-arrow-sel)" : "url(#beat-arrow)"}
                  className="pointer-events-none"
                />
              </g>
            );
          })}
          {linkDrag && (() => {
            const a = outPort(linkDrag.from);
            const d = linkPath(a, { x: linkDrag.x, y: linkDrag.y });
            return <path d={d} fill="none" stroke="#111827" strokeWidth={1.5} strokeDasharray="4,3" markerEnd="url(#beat-arrow)" />;
          })()}
        </svg>
        {positioned.map(({ beat, x, y }) => {
          const isTarget = hoverTarget === beat.id;
          const isEditing = editingBeat === beat.id;
          return (
            <div
              key={beat.id}
              data-node={beat.id}
              data-testid="beat-node"
              data-beat-id={beat.id}
              className={`absolute rounded border bg-white p-2 shadow-sm ${isEditing ? "cursor-default border-blue-500 ring-2 ring-blue-200" : "cursor-grab touch-none"} ${
                isTarget ? "border-neutral-800 ring-2 ring-neutral-300" : isEditing ? "" : "border-neutral-300"
              }`}
              style={{ left: x, top: y, width: NODE_W, minHeight: NODE_H }}
              onPointerDown={e => onNodePointerDown(e, beat.id, x, y)}
            >
              {isEditing && editDraft ? (
                <div className="space-y-1" onPointerDown={e => e.stopPropagation()}>
                  <input
                    data-testid="beat-node-title-input"
                    autoFocus
                    value={editDraft.title}
                    onChange={e => setEditDraft({ ...editDraft, title: e.target.value })}
                    onKeyDown={e => {
                      if (e.key === "Enter") commitEditor();
                      else if (e.key === "Escape") cancelEditor();
                    }}
                    placeholder="Beat title"
                    className="w-full rounded border border-neutral-300 px-1 py-0.5 text-xs font-semibold text-neutral-800 outline-none focus:border-blue-500"
                  />
                  <textarea
                    data-testid="beat-node-body-input"
                    value={editDraft.body}
                    onChange={e => setEditDraft({ ...editDraft, body: e.target.value })}
                    onKeyDown={e => {
                      if (e.key === "Escape") cancelEditor();
                    }}
                    rows={3}
                    placeholder="Description"
                    className="w-full resize-none rounded border border-neutral-300 px-1 py-0.5 text-[11px] text-neutral-600 outline-none focus:border-blue-500"
                  />
                  <div className="flex justify-end gap-1">
                    <button type="button" onClick={cancelEditor} className="rounded px-1.5 py-0.5 text-[10px] text-neutral-500 hover:bg-neutral-100">
                      Cancel
                    </button>
                    <button type="button" data-testid="beat-node-save" onClick={commitEditor} className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-white hover:bg-neutral-900">
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="truncate pr-1 text-xs font-semibold text-neutral-800">{beat.title || "(untitled beat)"}</p>
                  <p className="mt-1 line-clamp-3 text-[11px] text-neutral-500">{beat.body}</p>
                  <p className="mt-1 text-[10px] text-neutral-400">{beat.sceneCount} scene{beat.sceneCount === 1 ? "" : "s"}</p>
                </>
              )}
              {/* LEFT port — leads IN (dependency target); arrow points into the node. */}
              <span
                data-testid="beat-port-in"
                title="Incoming dependencies arrive here"
                className="absolute left-0 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-neutral-400 bg-white text-neutral-500"
                style={{ width: PORT, height: PORT }}
              >
                <ChevronRightIcon className="pointer-events-none h-2.5 w-2.5" />
              </span>
              {/* RIGHT port — leads OUT (drag to another beat to depend on it); arrow points out. */}
              <span
                data-testid="beat-port-out"
                title="Drag to another beat to add a dependency"
                onPointerDown={e => onOutPointerDown(e, beat.id)}
                className="absolute right-0 top-1/2 flex -translate-y-1/2 translate-x-1/2 cursor-crosshair items-center justify-center rounded-full border border-neutral-500 bg-neutral-700 text-white hover:bg-neutral-900"
                style={{ width: PORT, height: PORT }}
              >
                <ChevronRightIcon className="pointer-events-none h-2.5 w-2.5" />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
