const { registerHooks } = require("node:module")
const path = require("node:path")

const root = path.resolve(__dirname, "..")

registerHooks({
  resolve(specifier, context, nextResolve) {
    let target = specifier
    if (target.startsWith("@/")) target = path.join(root, target.slice(2))
    if (target === "next/server") target += ".js"
    try {
      return nextResolve(target, context)
    } catch (error) {
      if (error.code !== "ERR_MODULE_NOT_FOUND") throw error
      return nextResolve(`${target}.ts`, context)
    }
  },
})
