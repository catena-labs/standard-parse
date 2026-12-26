import type { StandardSchemaV1 } from "./types"
import { ValidationError } from "./validation-error"

// `instanceof Promise` is false for a Promise from another realm (an iframe, a
// `node:vm` context), so also look at the shape: a validation result always has
// `issues` or `value`, and a Promise has neither.
function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  if (value instanceof Promise) {
    return true
  }
  if (typeof value !== "object" || value === null) {
    return false
  }
  if ("issues" in value || "value" in value) {
    return false
  }
  return "then" in value && typeof value.then === "function"
}

/**
 * Parse the input into the schema
 * @param schema - The schema to parse against
 * @param input - The input to parse
 * @returns The parsed output
 */
export function safeParse<TSchema extends StandardSchemaV1>(
  schema: TSchema,
  input: unknown
): StandardSchemaV1.Result<StandardSchemaV1.InferOutput<TSchema>> {
  const result = schema["~standard"].validate(input)
  if (isPromiseLike(result)) {
    throw new TypeError(
      "Async schemas are not supported: the schema's validate() returned a Promise"
    )
  }
  return result
}

/**
 * Parse the input into the schema
 * @param schema - The schema to parse against
 * @param input - The input to parse
 * @returns The parsed output
 */
export function parse<TSchema extends StandardSchemaV1>(
  schema: TSchema,
  input: unknown
): StandardSchemaV1.InferOutput<TSchema> {
  const result = safeParse(schema, input)

  // if the `issues` field exists, the validation failed
  if (result.issues) {
    throw new ValidationError(result.issues)
  }

  return result.value
}

/**
 * Check if the input is a valid output of the schema
 * @param schema - The schema to check against
 * @param input - The input to check
 * @returns True if the input is a valid output of the schema, false otherwise
 */
export function is<TSchema extends StandardSchemaV1>(
  schema: TSchema,
  input: unknown
): input is StandardSchemaV1.InferOutput<TSchema> {
  const result = safeParse(schema, input)
  return result.issues === undefined
}
