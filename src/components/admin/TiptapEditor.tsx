"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TableKit } from "@tiptap/extension-table";
import { Image } from "@tiptap/extension-image";
import { Placeholder, CharacterCount } from "@tiptap/extensions";
import { DragHandle } from "@tiptap/extension-drag-handle-react";
import { api } from "@/lib/api";
import type { ApiPost } from "@/lib/models";

// TipTap/ProseMirror rebuild of the article editor. Replaces the old
// contentEditable + document.execCommand surface. Stores/loads plain HTML so
// existing posts render unchanged (verified: all posts round-trip with zero
// content loss before this replaced the old editor).

export type RichTextEditorHandle = {
  insertHTML: (html: string) => void;
  setContent: (html: string) => void;
  focus: () => void;
};

type Props = {
  value: string;
  onChange: (html: string) => void;
  onImageClick?: () => void;
  imageBusy?: boolean;
  placeholder?: string;
};

// Strip Word / Google Docs paste junk: inline styles, font sizes, mso cruft,
// empty paragraphs, and the <b style="font-weight:normal"> wrapper Docs wraps
// the whole document in. Headings stay headings; paragraphs normal weight.
function cleanPastedHtml(html: string): string {
  if (typeof window === "undefined") return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("b").forEach((b) => {
    if (/font-weight:\s*normal/i.test(b.getAttribute("style") || "")) b.replaceWith(...Array.from(b.childNodes));
  });
  doc.querySelectorAll("*").forEach((el) => {
    el.removeAttribute("style");
    el.removeAttribute("class");
    el.removeAttribute("id");
    if (/^(o:|v:|w:|xml$)/i.test(el.tagName)) el.remove();
  });
  doc.querySelectorAll("p").forEach((p) => {
    if (!p.textContent?.trim() && !p.querySelector("img")) p.remove();
  });
  return doc.body.innerHTML;
}

const TiptapEditor = forwardRef<RichTextEditorHandle, Props>(
  function TiptapEditor(
    { value, onChange, onImageClick, imageBusy, placeholder },
    ref,
  ) {
    const [linkOpen, setLinkOpen] = useState(false);
    const [linkUrl, setLinkUrl] = useState("");
    const [linkText, setLinkText] = useState("");
    const [linkNewTab, setLinkNewTab] = useState(false);
    const [linkRel, setLinkRel] = useState<"" | "nofollow" | "sponsored nofollow">("");
    const savedSel = useRef<{ from: number; to: number } | null>(null);
    // Internal-link search: lazily load published posts the first time the
    // link popup opens, then filter by title as the user types.
    const [posts, setPosts] = useState<Pick<ApiPost, "title" | "slug">[]>([]);
    // Word count + heading outline (jump-to-section).
    const [words, setWords] = useState(0);
    const [outline, setOutline] = useState<{ level: number; text: string; pos: number }[]>([]);
    const [showOutline, setShowOutline] = useState(false);

    function refreshStats(ed: Editor) {
      setWords(ed.storage.characterCount?.words?.() ?? 0);
      const items: { level: number; text: string; pos: number }[] = [];
      ed.state.doc.descendants((node, pos) => {
        if (node.type.name === "heading" && (node.attrs.level === 2 || node.attrs.level === 3)) {
          items.push({ level: node.attrs.level, text: node.textContent || "(untitled)", pos });
        }
      });
      setOutline(items);
    }

    const editor = useEditor({
      immediatelyRender: false,
      extensions: [
        StarterKit.configure({
          link: {
            openOnClick: false,
            autolink: true,
            HTMLAttributes: { rel: "noopener noreferrer", target: null },
          },
        }),
        Image.configure({ HTMLAttributes: { class: "rounded-lg" } }),
        TableKit.configure({ table: { resizable: true } }),
        Placeholder.configure({ placeholder: placeholder ?? "Start writing…" }),
        CharacterCount,
      ],
      content: value || "",
      editorProps: {
        attributes: {
          class:
            "prose-article min-h-[420px] w-full rounded-xl border border-white/10 bg-background px-4 py-3 text-sm outline-none focus:border-violet-500/40",
        },
        transformPastedHTML: cleanPastedHtml,
      },
      onCreate: ({ editor }) => refreshStats(editor),
      onUpdate: ({ editor }) => {
        onChange(editor.getHTML());
        refreshStats(editor);
      },
    });

    useImperativeHandle(ref, () => ({
      insertHTML(html: string) {
        editor?.chain().focus().insertContent(html).run();
      },
      // Replace the whole document (used when restoring a version). Emit an
      // update so the parent's `content` state stays in sync.
      setContent(html: string) {
        if (!editor) return;
        editor.commands.setContent(html);
        onChange(editor.getHTML());
      },
      focus() {
        editor?.chain().focus().run();
      },
    }));

    // Load the post list once, when the link popup is first opened.
    useEffect(() => {
      if (linkOpen && posts.length === 0) {
        api<ApiPost[]>("/posts?status=published&limit=500")
          .then((list) => setPosts(list.map((p) => ({ title: p.title, slug: p.slug }))))
          .catch(() => {});
      }
    }, [linkOpen, posts.length]);

    if (!editor) return null;

    function openLinkPopup() {
      if (!editor) return;
      const { from, to } = editor.state.selection;
      savedSel.current = { from, to };
      const prev = editor.getAttributes("link");
      setLinkUrl(prev.href ?? "");
      setLinkText(editor.state.doc.textBetween(from, to) || "");
      setLinkNewTab(prev.target === "_blank");
      setLinkRel(
        prev.rel?.includes("sponsored") ? "sponsored nofollow" : prev.rel?.includes("nofollow") ? "nofollow" : "",
      );
      setLinkOpen(true);
    }

    function applyLink(url = linkUrl, text = linkText) {
      if (!editor) return;
      const sel = savedSel.current;
      const rel = ["noopener noreferrer", linkRel].filter(Boolean).join(" ");
      const attrs = { href: url.trim(), target: linkNewTab ? "_blank" : null, rel };
      let chain = editor.chain().focus();
      if (sel) chain = chain.setTextSelection(sel);
      const hasSelection = sel && sel.from !== sel.to;
      if (!hasSelection && text.trim()) {
        chain.insertContent({ type: "text", text: text.trim(), marks: [{ type: "link", attrs }] }).run();
      } else {
        chain.extendMarkRange("link").setLink(attrs).run();
      }
      setLinkOpen(false);
    }

    function removeLink() {
      editor?.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinkOpen(false);
    }

    // Jump the editor to a heading from the outline.
    function goTo(pos: number) {
      editor?.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();
    }

    // Internal search matches when the URL field holds a plain search term
    // (not an absolute or root-relative URL).
    const term = linkUrl.trim().toLowerCase();
    const showSearch = term.length >= 2 && !/^(https?:\/\/|\/)/.test(linkUrl.trim());
    const matches = showSearch
      ? posts.filter((p) => p.title.toLowerCase().includes(term)).slice(0, 6)
      : [];

    const inTable = editor.isActive("table");

    return (
      <div>
        <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-lg bg-background border border-white/10">
          <Btn t="Undo (Ctrl+Z)" on={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}>↶</Btn>
          <Btn t="Redo (Ctrl+Y)" on={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}>↷</Btn>
          <Sep />
          <Btn t="Bold" active={editor.isActive("bold")} on={() => editor.chain().focus().toggleBold().run()}><b>B</b></Btn>
          <Btn t="Italic" active={editor.isActive("italic")} on={() => editor.chain().focus().toggleItalic().run()}><i>I</i></Btn>
          <Btn t="Underline" active={editor.isActive("underline")} on={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></Btn>
          <Btn t="Strikethrough" active={editor.isActive("strike")} on={() => editor.chain().focus().toggleStrike().run()}><s>S</s></Btn>
          <Sep />
          <Btn t="Heading 2" active={editor.isActive("heading", { level: 2 })} on={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</Btn>
          <Btn t="Heading 3" active={editor.isActive("heading", { level: 3 })} on={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>H3</Btn>
          <Btn t="Paragraph" active={editor.isActive("paragraph")} on={() => editor.chain().focus().setParagraph().run()}>P</Btn>
          <Sep />
          <Btn t="Bulleted list" active={editor.isActive("bulletList")} on={() => editor.chain().focus().toggleBulletList().run()}>•</Btn>
          <Btn t="Numbered list" active={editor.isActive("orderedList")} on={() => editor.chain().focus().toggleOrderedList().run()}>1.</Btn>
          <Btn t="Quote" active={editor.isActive("blockquote")} on={() => editor.chain().focus().toggleBlockquote().run()}>❝</Btn>
          <Btn t="Inline code" active={editor.isActive("code")} on={() => editor.chain().focus().toggleCode().run()}>{"</>"}</Btn>
          <Btn t="Code block" active={editor.isActive("codeBlock")} on={() => editor.chain().focus().toggleCodeBlock().run()}>{"{ }"}</Btn>
          <Sep />
          <Btn t="Link" active={editor.isActive("link")} on={openLinkPopup}>🔗</Btn>
          <Btn t="Horizontal rule" on={() => editor.chain().focus().setHorizontalRule().run()}>—</Btn>
          <Btn t="Insert table" on={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>⊞</Btn>
          <Btn t="Clear formatting" on={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}>⌫</Btn>
          {onImageClick && (
            <div className="ml-auto">
              <Btn t="Insert image" disabled={imageBusy} on={onImageClick}>
                {imageBusy ? "…" : "🖼"}<span className="ml-1 hidden sm:inline">Image</span>
              </Btn>
            </div>
          )}
        </div>

        {inTable && (
          <div className="flex flex-wrap items-center gap-1 mt-2 p-1.5 rounded-lg bg-background border border-white/10 text-xs">
            <span className="px-1 text-foreground-subtle">Table:</span>
            <Btn t="Add row below" on={() => editor.chain().focus().addRowAfter().run()}>+ Row</Btn>
            <Btn t="Delete row" on={() => editor.chain().focus().deleteRow().run()}>− Row</Btn>
            <Btn t="Add column after" on={() => editor.chain().focus().addColumnAfter().run()}>+ Col</Btn>
            <Btn t="Delete column" on={() => editor.chain().focus().deleteColumn().run()}>− Col</Btn>
            <Btn t="Toggle header row" on={() => editor.chain().focus().toggleHeaderRow().run()}>Header</Btn>
            <Btn t="Delete table" on={() => editor.chain().focus().deleteTable().run()}>Delete</Btn>
          </div>
        )}

        {linkOpen && (
          <div className="mt-2 p-3 rounded-lg bg-background border border-violet-500/30 space-y-2 text-sm">
            <div className="flex flex-col sm:flex-row gap-2">
              <input autoFocus value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://… , /blog/slug, or search a post"
                className="flex-1 rounded-md border border-white/10 bg-background px-2 py-1" />
              <input value={linkText} onChange={(e) => setLinkText(e.target.value)} placeholder="Anchor text (optional)"
                className="flex-1 rounded-md border border-white/10 bg-background px-2 py-1" />
            </div>
            {matches.length > 0 && (
              <div className="rounded-md border border-white/10 divide-y divide-white/5 max-h-44 overflow-auto">
                {matches.map((p) => (
                  <button key={p.slug} type="button"
                    onClick={() => { setLinkUrl(`/blog/${p.slug}`); if (!linkText.trim()) setLinkText(p.title); }}
                    className="w-full text-left px-2 py-1.5 hover:bg-white/5 text-foreground-muted text-xs">
                    <span className="text-foreground">{p.title}</span>
                    <span className="text-foreground-subtle"> — /blog/{p.slug}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={linkNewTab} onChange={(e) => setLinkNewTab(e.target.checked)} /> Open in new tab
              </label>
              <select value={linkRel} onChange={(e) => setLinkRel(e.target.value as typeof linkRel)}
                className="rounded-md border border-white/10 bg-background px-2 py-1">
                <option value="">rel: default (dofollow)</option>
                <option value="nofollow">rel: nofollow</option>
                <option value="sponsored nofollow">rel: sponsored + nofollow</option>
              </select>
              <div className="ml-auto flex items-center gap-2">
                {editor.isActive("link") && <button type="button" onClick={removeLink} className="text-rose-300 hover:underline">Remove</button>}
                <button type="button" onClick={() => setLinkOpen(false)} className="text-foreground-subtle hover:text-foreground">Cancel</button>
                <button type="button" onClick={() => applyLink()} disabled={!linkUrl.trim()} className="btn-primary text-xs disabled:opacity-50">Apply</button>
              </div>
            </div>
          </div>
        )}

        <div className="relative mt-3">
          {/* Drag handle: appears next to the hovered block; drag to reorder. */}
          <DragHandle editor={editor}>
            <div className="flex h-6 w-5 cursor-grab items-center justify-center rounded text-foreground-subtle hover:bg-white/10 active:cursor-grabbing" title="Drag to move block">
              ⠿
            </div>
          </DragHandle>
          <EditorContent editor={editor} />
        </div>

        {/* Word count + jump-to-heading outline. */}
        <div className="mt-2 flex items-center gap-3 text-xs text-foreground-subtle">
          <span>{words.toLocaleString()} words</span>
          {outline.length > 0 && (
            <button type="button" onClick={() => setShowOutline((o) => !o)} className="hover:text-foreground">
              {showOutline ? "Hide outline" : `Outline (${outline.length})`}
            </button>
          )}
        </div>
        {showOutline && outline.length > 0 && (
          <div className="mt-2 max-h-52 overflow-auto rounded-lg border border-white/10 bg-background p-2">
            {outline.map((h, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(h.pos)}
                className={`block w-full truncate rounded px-2 py-1 text-left text-xs hover:bg-white/5 ${
                  h.level === 3 ? "pl-6 text-foreground-subtle" : "text-foreground-muted"
                }`}
              >
                {h.text}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  },
);

export default TiptapEditor;

function Btn({ t, on, active, disabled, children }: {
  t: string; on: () => void; active?: boolean; disabled?: boolean; children: ReactNode;
}) {
  return (
    <button type="button" title={t} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={on}
      className={`min-w-[32px] h-8 px-2 rounded-md text-sm hover:bg-white/5 disabled:opacity-40 ${active ? "bg-white/10 text-foreground" : "text-foreground-muted"}`}>
      {children}
    </button>
  );
}

function Sep() {
  return <span className="w-px h-5 bg-white/10 mx-0.5" />;
}
