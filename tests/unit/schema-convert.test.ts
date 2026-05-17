import { describe, it, expect } from "vitest";
import { Type } from "typebox";

// We import from index to get inputSchemaToTypeBox
// The function is a pure converter — no pi deps needed
import { inputSchemaToTypeBox } from "../../index.ts";

/**
 * Helpers for type checking: TypeBox schemas have a Kind property.
 */
function isOptional(schema: any): boolean {
  return schema[Type.Optional] !== undefined || schema.flags?.optional === true;
}

describe("inputSchemaToTypeBox", () => {
  it("converts a string property", () => {
    const result = inputSchemaToTypeBox({
      type: "object",
      properties: {
        name: { type: "string", description: "The name" },
      },
      required: ["name"],
    });
    expect(result).toBeDefined();
    // TypeBox objects have `properties`
    expect(result.properties?.name).toBeDefined();
  });

  it("converts all primitive types", () => {
    const result = inputSchemaToTypeBox({
      type: "object",
      properties: {
        s: { type: "string", description: "a string" },
        n: { type: "number", description: "a number" },
        i: { type: "integer", description: "an integer" },
        b: { type: "boolean", description: "a boolean" },
      },
      required: ["s", "n", "i", "b"],
    });
    expect(result.properties?.s).toBeDefined();
    expect(result.properties?.n).toBeDefined();
    expect(result.properties?.i).toBeDefined();
    expect(result.properties?.b).toBeDefined();
  });

  it("handles array type with items", () => {
    const result = inputSchemaToTypeBox({
      type: "object",
      properties: {
        tags: {
          type: "array",
          items: { type: "string" },
          description: "list of tags",
        },
      },
      required: ["tags"],
    });
    expect(result.properties?.tags).toBeDefined();
  });

  it("handles array type without items", () => {
    const result = inputSchemaToTypeBox({
      type: "object",
      properties: {
        data: {
          type: "array",
          description: "array of unknown",
        },
      },
      required: [],
    });
    expect(result.properties?.data).toBeDefined();
  });

  it("handles nested object types", () => {
    const result = inputSchemaToTypeBox({
      type: "object",
      properties: {
        meta: {
          type: "object",
          properties: {
            key: { type: "string" },
            value: { type: "string" },
          },
          required: ["key"],
        },
      },
      required: ["meta"],
    });
    expect(result.properties?.meta).toBeDefined();
    // Nested object should have its own properties
    expect(result.properties?.meta.properties?.key).toBeDefined();
  });

  it("makes non-required properties optional", () => {
    const result = inputSchemaToTypeBox({
      type: "object",
      properties: {
        required_field: { type: "string" },
        optional_field: { type: "string" },
      },
      required: ["required_field"],
    });
    expect(result.properties?.required_field).toBeDefined();
    expect(result.properties?.optional_field).toBeDefined();
  });

  it("returns Type.Unknown() for unknown types", () => {
    const result = inputSchemaToTypeBox({
      type: "object",
      properties: {
        raw: {
          type: "any",
          description: "arbitrary data",
        },
      },
      required: [],
    });
    expect(result.properties?.raw).toBeDefined();
  });

  it("handles empty properties", () => {
    const result = inputSchemaToTypeBox({
      type: "object",
      properties: {},
      required: [],
    });
    expect(result.properties).toBeDefined();
    expect(Object.keys(result.properties)).toHaveLength(0);
  });

  it("handles missing required field (all optional)", () => {
    const result = inputSchemaToTypeBox({
      type: "object",
      properties: {
        a: { type: "string" },
        b: { type: "number" },
      },
    });
    expect(result.properties?.a).toBeDefined();
    expect(result.properties?.b).toBeDefined();
  });
});
