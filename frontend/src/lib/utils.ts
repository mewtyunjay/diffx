import { createCn } from "cn/config"

export const cn = createCn<"type-scale">({
  extend: {
    classGroups: {
      "type-scale": [{ type: ["title", "label", "body", "caption", "code"] }],
    },
    conflictingClassGroups: {
      "type-scale": ["font-size", "leading", "tracking", "font-weight", "font-family"],
      "font-size": ["type-scale"],
    },
  },
})
