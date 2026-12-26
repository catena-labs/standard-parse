import { types } from "node:util"
import { runInNewContext } from "node:vm"

import { type } from "arktype"
import * as v from "valibot"
import { describe, expect, it, vi } from "vitest"
import { z as zodV4 } from "zod"
import { z as zodV3 } from "zod-v3"

import * as s from "./standard-schema"
import type { StandardSchemaV1 } from "./types"
import { ValidationError } from "./validation-error"

const schemaLibraries = {
  arktype: {
    schema: type({
      name: "string>=3"
    }),
    errorMessage: "name must be at least length 3 (was 1)"
  },
  valibot: {
    schema: v.object({
      name: v.pipe(v.string(), v.minLength(3))
    }),
    errorMessage: "Invalid length: Expected >=3 but received 1"
  },
  "zod/v4": {
    schema: zodV4.object({
      name: zodV4.string().min(3)
    }),
    errorMessage: "Too small: expected string to have >=3 characters"
  },
  "zod/v3": {
    schema: zodV3.object({
      name: zodV3.string().min(3)
    }),
    errorMessage: "String must contain at least 3 character(s)"
  }
}

describe.each(Object.entries(schemaLibraries))(
  "%s",
  (_name, { schema, errorMessage }) => {
    describe("safeParse()", () => {
      it("returns the parsed value", () => {
        const result = s.safeParse(schema, { name: "John" })
        if (result.issues) {
          throw new Error("Validation failed")
        }
        expect(result.value).toEqual({ name: "John" })
      })

      it("returns the issues if the input is invalid", () => {
        const result = s.safeParse(schema, { name: "J" })
        expect(result.issues).toBeDefined()
        if (!result.issues) {
          throw new Error("Validation failed")
        }
        expect(result.issues[0]?.message).toBe(errorMessage)
      })
    })

    describe("parse()", () => {
      it("returns the parsed value", () => {
        const result = s.parse(schema, { name: "John" })
        expect(result).toEqual({ name: "John" })
      })

      it("throws a ValidationError if the input is invalid", () => {
        expect(() => s.parse(schema, { name: "J" })).toThrow(ValidationError)
      })
    })

    describe("is()", () => {
      it("returns true if the input is valid", () => {
        expect(s.is(schema, { name: "John" })).toBe(true)
      })

      it("returns false if the input is invalid", () => {
        expect(s.is(schema, { name: "J" })).toBe(false)
      })
    })
  }
)

describe("async schemas", () => {
  it("throws a TypeError identifying the schema, not the input", () => {
    const schema = v.objectAsync({
      name: v.pipeAsync(
        v.string(),
        v.checkAsync(() => Promise.resolve(true))
      )
    })

    const expectedMessage =
      "Async schemas are not supported: the schema's validate() returned a Promise"

    expect(() => s.safeParse(schema, { name: "John" })).toThrow(TypeError)
    expect(() => s.safeParse(schema, { name: "John" })).toThrow(expectedMessage)
    expect(() => s.parse(schema, { name: "John" })).toThrow(expectedMessage)
    expect(() => s.is(schema, { name: "John" })).toThrow(expectedMessage)
  })
})

type Validate = StandardSchemaV1.Props["validate"]

// Evaluates trusted, hardcoded source in a separate JavaScript realm, so the
// values it returns do not share this realm's prototypes.
function foreignValidate(source: string): Validate {
  const validate: Validate = runInNewContext(source)
  return validate
}

function createSchema(validate: Validate) {
  const spy = vi.fn<Validate>(validate)
  const schema: StandardSchemaV1 = {
    "~standard": { version: 1, vendor: "test", validate: spy }
  }
  return { schema, spy }
}

describe("validation results from another realm", () => {
  const asyncValidators = {
    "a Promise": foreignValidate(
      `async () => ({ issues: [{ message: "invalid" }] })`
    ),
    "a Promise subclass with a custom toStringTag": foreignValidate(`
      class CustomPromise extends Promise {
        get [Symbol.toStringTag]() { return "CustomPromise" }
      }
      () => CustomPromise.resolve({ issues: [{ message: "invalid" }] })
    `)
  }

  describe.each(Object.entries(asyncValidators))(
    "async validation returning %s",
    (_name, validate) => {
      it("is a native Promise that is not an instance of this realm's Promise", () => {
        const result = validate(undefined)

        expect(types.isPromise(result)).toBe(true)
        expect(result instanceof Promise).toBe(false)
      })

      it.each([
        ["safeParse", s.safeParse],
        ["parse", s.parse],
        ["is", s.is]
      ])("%s() throws synchronously", (_api, api) => {
        const { schema, spy } = createSchema(validate)

        expect(() => api(schema, "input")).toThrow(TypeError)
        expect(spy).toHaveBeenCalledTimes(1)
        expect(() => api(schema, "input")).toThrow(
          "Async schemas are not supported: the schema's validate() returned a Promise"
        )
      })
    }
  )

  describe("synchronous results that resemble async ones", () => {
    const foreignSuccess: StandardSchemaV1.SuccessResult<number> =
      runInNewContext("({ value: 42 })")
    const foreignFailure: StandardSchemaV1.FailureResult = runInNewContext(
      `({ issues: [{ message: "invalid" }] })`
    )
    const foreignPromise: Promise<number> = runInNewContext(
      "Promise.resolve(42)"
    )

    const successResults = {
      "a result object from another realm": foreignSuccess,
      "extra metadata": { value: 42, meta: "extra" },
      "an undefined value": { value: undefined },
      "a Promise value": { value: Promise.resolve(42) },
      "a Promise value from another realm": {
        value: foreignPromise
      },
      "a toStringTag of Promise": {
        value: 42,
        [Symbol.toStringTag]: "Promise"
      },
      "a throwing toStringTag getter": {
        value: 42,
        get [Symbol.toStringTag](): string {
          throw new Error("toStringTag should not be read")
        }
      }
    }

    it.each(Object.entries(successResults))(
      "succeeds with %s",
      (_name, result) => {
        const { schema } = createSchema(() => result)

        expect(s.safeParse(schema, "input")).toBe(result)
        expect(s.parse(schema, "input")).toBe(result.value)
        expect(s.is(schema, "input")).toBe(true)
      }
    )

    const failureResults = {
      "a result object from another realm": foreignFailure,
      "extra metadata": { issues: [{ message: "invalid" }], meta: "extra" },
      "a toStringTag of Promise": {
        issues: [{ message: "invalid" }],
        [Symbol.toStringTag]: "Promise"
      }
    }

    it.each(Object.entries(failureResults))(
      "fails with %s",
      (_name, result) => {
        const { schema } = createSchema(() => result)

        expect(s.safeParse(schema, "input")).toBe(result)
        expect(() => s.parse(schema, "input")).toThrow(ValidationError)
        expect(s.is(schema, "input")).toBe(false)
      }
    )
  })
})
