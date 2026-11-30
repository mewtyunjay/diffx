import { Code2, GitCommitHorizontal, GitMerge, GitPullRequest, type LucideIcon } from "lucide-react"

import { TabsList, TabsTrigger } from "@/components/ui/tabs"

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

export function SidebarPanelTabs({ tabs }: { tabs: SidebarPanelTabDefinition[] }) {
  return (
    <TabsList aria-label="Sidebar panel">
      {tabs.map(({ id, label, Icon }) => (
        <TabsTrigger key={id} value={id}>
          <Icon />
          <span>{label}</span>
        </TabsTrigger>
      ))}
    </TabsList>
  )
}

export function SidebarPanelEmpty({ label }: { label: string }) {
  return (
    <div className="flex min-h-32 items-center justify-center px-4 py-8">
      <p className="text-center type-meta text-sidebar-foreground/50">{label}</p>
    </div>
  )
}
