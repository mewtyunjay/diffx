import { expect, test } from "bun:test"

import { cn } from "@/lib/utils"

test("cn merges type-* classes with Tailwind type utilities", () => {
  expect(cn("type-label", "text-xs leading-5")).toBe("text-xs leading-5")
  expect(cn("type-label", "type-code")).toBe("type-code")
  expect(cn("font-medium text-sm", "type-body")).toBe("type-body")
  expect(cn("type-body", "type-data")).toBe("type-body type-data")
  expect(cn("font-sans type-caption")).toBe("font-sans type-caption")
})
