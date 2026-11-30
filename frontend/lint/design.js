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

const TYPE_OVERRIDE =
  /(?:^|[\s"'`])(?:[^\s"'`]+:)?(?:text-(?:xs|sm|base|lg|\d*xl)|font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|mono|sans|serif)|leading-[\w.]+|tracking-[\w.]+)(?=$|[\s"'`])/

/** @type {Parameters<import("oxlint/plugins-dev").RuleTester["run"]>[1]} */
const noTypeOverride = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      typeOverride:
        "Use one type-* class instead of size, weight, leading or family utilities: type-title, type-label, type-body, type-caption, type-code. See DESIGN.md.",
    },
  },
  create(context) {
    return {
      ":matches(Literal, TemplateElement)"(node) {
        const text = node.type === "TemplateElement" ? node.value.raw : node.value
        if (typeof text === "string" && TYPE_OVERRIDE.test(text)) {
          context.report({ node, messageId: "typeOverride" })
        }
      },
    }
  },
}

export default {
  meta: { name: "diffx-design" },
  rules: {
    "no-text-shade": noTextShade,
    "no-type-override": noTypeOverride,
  },
}
