import { expect, test } from "bun:test"

import { cn } from "@/lib/utils"

test("cn merges type-* classes with Tailwind type utilities", () => {
  expect(cn("type-meta font-medium", "text-xs leading-5")).toBe("font-medium text-xs leading-5")
  expect(cn("type-meta", "type-mono-meta")).toBe("type-mono-meta")
  expect(cn("text-sm", "type-meta")).toBe("type-meta")
  expect(cn("type-meta", "type-data")).toBe("type-meta type-data")
})
