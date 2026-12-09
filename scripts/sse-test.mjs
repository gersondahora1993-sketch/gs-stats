const controller = new AbortController();
const res = await fetch("http://localhost:3001/api/live/stream", { signal: controller.signal });
console.log("status", res.status, res.headers.get("content-type"));
const reader = res.body.getReader();
const decoder = new TextDecoder();
let buffer = "";
const started = Date.now();
while (Date.now() - started < 9000) {
  const { value, done } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
  if (buffer.includes("\n\n")) {
    console.log(buffer.slice(0, 500));
    break;
  }
}
controller.abort();
process.exit(0);
