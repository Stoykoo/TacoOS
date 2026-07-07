import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/security.js";

describe("password hashing", () => {
  it("accepts the original password and rejects a different one", async () => {
    const stored = await hashPassword("correct horse battery staple");
    expect(await verifyPassword("correct horse battery staple", stored)).toBe(true);
    expect(await verifyPassword("wrong password", stored)).toBe(false);
  });
});
