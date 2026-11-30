import { Code2, GitCommitHorizontal, GitMerge, GitPullRequest, type LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export type SidebarPanelTab = "current" | "pull-request" | "conflicts" | "commits"

export type SidebarPanelTabDefinition = {
  id: SidebarPanelTab
  label: string
  Icon: LucideIcon
}

export const SIDEBAR_PANEL_TABS: SidebarPanelTabDefinition[] = [
  {
    id: "current",
    label: "Diff",
    Icon: Code2,
  },
  {
    id: "pull-request",
    label: "PR",
    Icon: GitPullRequest,
  },
  {
    id: "conflicts",
    label: "Conflicts",
    Icon: GitMerge,
  },
  {
    id: "commits",
    label: "Commits",
    Icon: GitCommitHorizontal,
  },
]

type SidebarPanelTabsProps = {
  activeTab: SidebarPanelTab
  tabs: SidebarPanelTabDefinition[]
  onSelectTab: (tab: SidebarPanelTab) => void
}

export function SidebarPanelTabs({ activeTab, tabs, onSelectTab }: SidebarPanelTabsProps) {
  return (
    <div
      className="-mx-2 mb-3 flex min-h-11 items-end gap-1 border-b border-sidebar-border/70 px-2"
      role="tablist"
      aria-label="Sidebar panel"
    >
      {tabs.map(({ id, label, Icon }) => {
        const isActive = id === activeTab

        return (
          <Button
            key={id}
            variant="tab"
            size="tab"
            role="tab"
            aria-selected={isActive}
            aria-controls={`sidebar-panel-${id}`}
            onClick={() => onSelectTab(id)}
          >
            <Icon className="size-3.5 shrink-0" />
            <span className="whitespace-nowrap">{label}</span>
          </Button>
        )
      })}
    </div>
  )
}

export function SidebarPanelEmpty({ label }: { label: string }) {
  return (
    <div className="flex min-h-32 items-center justify-center px-4 py-8">
      <p className="text-center type-meta text-sidebar-foreground/50">{label}</p>
    </div>
  )
}
