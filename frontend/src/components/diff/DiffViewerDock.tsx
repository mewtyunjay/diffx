import { ArrowUp, MessageSquareText } from "lucide-react"
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react"

import {
  BottomDockSurface,
  type DockState,
} from "@/components/diff/BottomDockSurface"
import { Button } from "@/components/ui/button"

export type DiffViewerDockProps = {
  state: DockState
  title: string
  summary?: string
  onHeaderClick: () => void
  className?: string
  style?: CSSProperties
  prompt: string
  onPromptChange: (value: string) => void
  auxiliaryContent?: ReactNode
}

function ChatDockComposer({
  prompt,
  onPromptChange,
}: Pick<DiffViewerDockProps, "prompt" | "onPromptChange">) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) {
      return
    }

    textarea.style.height = "0px"
    const nextHeight = Math.min(textarea.scrollHeight, 220)
    textarea.style.height = `${Math.max(nextHeight, 96)}px`
    textarea.style.overflowY = textarea.scrollHeight > 220 ? "auto" : "hidden"
  }, [prompt])

  return (
    <div className="surface-panel-strong overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
      <div className="px-4 pt-4">
        <div className="surface-chip mb-3 inline-flex items-center gap-2 px-2.5 py-1 type-overline text-muted-foreground">
          <MessageSquareText className="size-3.5" />
          Chat
        </div>

        <textarea
          ref={textareaRef}
          value={prompt}
          onChange={(event) => onPromptChange(event.target.value)}
          rows={1}
          placeholder='Ask anything about this diff. "What changed here?"'
          className="w-full resize-none border-0 bg-transparent type-body text-foreground outline-none placeholder:text-muted-foreground"
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-border/60 px-4 py-3">
        <p className="type-meta text-muted-foreground">
          Prompt grows in place before it starts scrolling.
        </p>

        <Button
          type="button"
          size="icon-sm"
          disabled={!prompt.trim()}
          aria-label="Send prompt"
        >
          <ArrowUp className="size-4" />
        </Button>
      </div>
    </div>
  )
}

export function DiffViewerDock(props: DiffViewerDockProps) {
  return (
    <BottomDockSurface
      title={props.title}
      summary={props.summary}
      state={props.state}
      onHeaderClick={props.onHeaderClick}
      className={props.className}
      style={props.style}
      auxiliaryContent={props.auxiliaryContent}
      compactContent={
        <ChatDockComposer prompt={props.prompt} onPromptChange={props.onPromptChange} />
      }
    />
  )
}
