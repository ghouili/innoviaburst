import { test, expect } from "@playwright/test";

test("INDEXNOW: the public key file is served and contains exactly its own name", async ({ request }) => {
  const res = await request.get("/9178f7c6b60e7d0118a6ecf67e063946.txt");
  expect(res.status()).toBe(200);
  expect((await res.text()).trim()).toBe("9178f7c6b60e7d0118a6ecf67e063946");
});
