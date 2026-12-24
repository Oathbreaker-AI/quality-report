export class EventStreamParser {
  constructor({ onEvent, onRetry, maxEventBytes = Infinity }) {
    this.onEvent = onEvent;
    this.onRetry = onRetry ?? (() => {});
    this.max = maxEventBytes;
    this.decoder = new TextDecoder();
    this.text = "";
    this.skipLineFeed = false;
    this.lastEventId = "";
    this.ended = false;
    this.reset();
  }

  reset() {
    this.type = "";
    this.data = [];
    this.size = -1;
    this.dropped = false;
  }

  push(chunk) {
    if (this.ended) throw new Error("The stream has ended");
    this.text += this.decoder.decode(chunk, { stream: true });
    for (;;) {
      if (this.skipLineFeed && this.text) {
        if (this.text[0] === "\n") this.text = this.text.slice(1);
        this.skipLineFeed = false;
      }
      const at = this.text.search(/[\r\n]/);
      if (at < 0) return;
      const line = this.text.slice(0, at);
      this.skipLineFeed = this.text[at] === "\r";
      this.text = this.text.slice(at + 1);
      this.line(line);
    }
  }

  end() {
    this.ended = true;
    this.text = "";
    this.reset();
  }

  line(line) {
    if (line === "") {
      const event = this.data.length && !this.dropped ? { type: this.type || "message", data: this.data.join("\n"), lastEventId: this.lastEventId } : null;
      this.reset();
      if (event) this.onEvent(event);
      return;
    }
    const colon = line.indexOf(":");
    if (colon === 0) return;
    const field = colon < 0 ? line : line.slice(0, colon);
    let value = colon < 0 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") this.type = value;
    else if (field === "id") { if (!value.includes("\0")) this.lastEventId = value; }
    else if (field === "retry") { if (/^[0-9]+$/.test(value)) this.onRetry(Number(value)); }
    else if (field === "data") {
      this.size += 1 + new TextEncoder().encode(value).length;
      if (this.size > this.max) { this.dropped = true; this.data = []; }
      else if (!this.dropped) this.data.push(value);
    }
  }
}
