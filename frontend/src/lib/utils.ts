import { createCn } from "cn/config"

export const cn = createCn<"type-scale">({
  extend: {
    classGroups: {
      "type-scale": [{ type: ["title", "body", "meta", "section-label", "overline", "mono-meta"] }],
    },
    conflictingClassGroups: {
      "type-scale": ["font-size", "leading", "tracking"],
      "font-size": ["type-scale"],
    },
  },
})
