const TEXT_SHADE =
  /(?:^|[\s"'`])(?:[^\s"'`]+:)?(?:text|placeholder)-(?!(?:xs|sm|base|lg|\d*xl)\/)[a-z][a-z-]*\/\d+(?=$|[\s"'`])/

/** @type {Parameters<import("oxlint/plugins-dev").RuleTester["run"]>[1]} */
const noTextShade = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      textShade:
        "Text shades come from roles, not opacity: text-foreground, text-foreground-secondary, text-muted-foreground, text-foreground-faint (or text-sidebar-primary-muted for accents). See DESIGN.md.",
    },
  },
  create(context) {
    return {
      ":matches(Literal, TemplateElement)"(node) {
        const text = node.type === "TemplateElement" ? node.value.raw : node.value
        if (typeof text === "string" && TEXT_SHADE.test(text)) {
          context.report({ node, messageId: "textShade" })
        }
      },
    }
  },
}

export default {
  meta: { name: "diffx-design" },
  rules: {
    "no-text-shade": noTextShade,
  },
}
