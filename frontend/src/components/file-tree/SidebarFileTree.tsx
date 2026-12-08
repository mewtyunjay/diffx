import { useCallback, useMemo, useRef, type ReactElement } from "react"
import { ChevronDown, ChevronRight, Folder, FolderOpen } from "lucide-react"

import {
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

import { FileTreeFileIcon } from "@/components/file-tree/file-icon"
import {
  flattenVisibleTree,
  flattenVisibleTreeNodes,
  type SidebarTreeFolderNode,
} from "@/components/file-tree/tree-model"

type SidebarFileTreeProps<T> = {
  root: SidebarTreeFolderNode<T>
  expandedPaths: string[]
  selectedPath: string | null
  showRoot?: boolean
  indent?: number
  density?: "compact" | "comfortable"
  getFileIndicatorClassName?: (data: T) => string | null
  getFileLanguage?: (data: T) => string | undefined
  renderFileAction?: (data: T) => ReactElement | null
  onToggleFolder: (path: string) => void
  onSelectFile: (path: string, data: T | undefined) => void
}

export function SidebarFileTree<T>({
  root,
  expandedPaths,
  selectedPath,
  showRoot = true,
  indent = 12,
  density = "comfortable",
  getFileIndicatorClassName,
  getFileLanguage,
  renderFileAction,
  onToggleFolder,
  onSelectFile,
}: SidebarFileTreeProps<T>) {
  const rows = useMemo(() => {
    const expandedPathSet = new Set(expandedPaths)
    return showRoot
      ? flattenVisibleTree(root, expandedPathSet)
      : flattenVisibleTreeNodes(root.children, expandedPathSet)
  }, [expandedPaths, root, showRoot])

  const menuRef = useRef<HTMLUListElement>(null)
  const prevSelectedPath = useRef(selectedPath)
  const selectedFileRef = useCallback(
    (button: HTMLButtonElement | null) => {
      if (!button || selectedPath === prevSelectedPath.current) return
      prevSelectedPath.current = selectedPath

      const focused = button.ownerDocument.activeElement
      if (focused?.hasAttribute("aria-current") && menuRef.current?.contains(focused)) {
        button.focus({ preventScroll: true })
      }
      button.scrollIntoView({ block: "nearest" })
    },
    [selectedPath],
  )

  return (
    <SidebarMenu ref={menuRef}>
      {rows.map((row) => {
        const isFile = row.kind === "file"
        const isSelected = isFile && row.path === selectedPath
        const indicatorClassName =
          isFile && row.data && getFileIndicatorClassName
            ? getFileIndicatorClassName(row.data)
            : null
        const fileLanguage =
          isFile && row.data && getFileLanguage ? getFileLanguage(row.data) : undefined
        const fileAction =
          isFile && row.data && renderFileAction ? renderFileAction(row.data) : null

        return (
          <SidebarMenuItem key={row.path}>
            <SidebarMenuButton
              ref={isSelected ? selectedFileRef : undefined}
              type="button"
              size={density === "compact" ? "sm" : "default"}
              isActive={isSelected}
              aria-current={isFile ? isSelected : undefined}
              onClick={() => (isFile ? onSelectFile(row.path, row.data) : onToggleFolder(row.path))}
              className="justify-start gap-2 rounded-md font-normal text-sidebar-foreground/86 transition-colors hover:bg-[var(--surface-sidebar-hover)] data-active:bg-surface-sidebar-selected data-active:hover:bg-surface-sidebar-selected data-active:!font-normal data-active:text-sidebar-foreground"
              style={{
                paddingLeft: `${2 + row.depth * indent}px`,
              }}
              title={row.path === "." ? "repo root" : row.path}
            >
              {isFile ? (
                indicatorClassName ? (
                  <span
                    aria-hidden="true"
                    className="flex size-3.5 shrink-0 items-center justify-center"
                  >
                    <span className={cn("size-2 rounded-full", indicatorClassName)} />
                  </span>
                ) : (
                  <span aria-hidden="true" className="size-3.5 shrink-0" />
                )
              ) : row.isExpanded ? (
                <ChevronDown className="size-3.5 text-sidebar-foreground/45" />
              ) : (
                <ChevronRight className="size-3.5 text-sidebar-foreground/40" />
              )}
              {isFile ? (
                <FileTreeFileIcon path={row.path} language={fileLanguage} />
              ) : row.isExpanded ? (
                <FolderOpen className="size-4 shrink-0 text-sidebar-primary/90" />
              ) : (
                <Folder className="size-4 shrink-0 text-sidebar-primary/75" />
              )}
              <span className="min-w-0 truncate">{row.name}</span>
            </SidebarMenuButton>
            {fileAction ? <SidebarMenuAction render={fileAction} /> : null}
          </SidebarMenuItem>
        )
      })}
    </SidebarMenu>
  )
}
