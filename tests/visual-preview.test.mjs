import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";

test("visual preview forces local mode and does not serve account files or APIs", async () => {
  const child = spawn(process.execPath, ["tools/visual-preview.mjs", "0"], { stdio: ["ignore", "pipe", "pipe"] });
  const stopped = once(child, "exit");
  try {
    const [chunk] = await once(child.stdout, "data", { signal: AbortSignal.timeout(5000) });
    const address = chunk.toString().match(/http:\/\/127\.0\.0\.1:[1-9]\d*/)?.[0];
    assert.ok(address);
    const result = await fetch(address);
    assert.equal(result.status, 200);
    assert.match(result.headers.get("content-security-policy"), /connect-src 'self'/);
    assert.match(await result.text(), /name="crest-local-preview" content="isolated"/);
    for (const path of ["/.git/config", "/.env", "/data.json", "/supabase/functions/crest-user-api/index.ts"]) {
      assert.equal((await fetch(address + path)).status, 404);
    }
    assert.equal((await fetch(address + "/progress-sync.js")).status, 200);
    assert.equal((await fetch(address, { method: "POST" })).status, 405);
  } finally {
    child.kill();
    await stopped;
  }
});
