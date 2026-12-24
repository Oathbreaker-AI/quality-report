export class IncludeError extends Error {
  constructor(message, chain, cause) {
    super(`${message}: ${chain.join(" > ")}`, cause === undefined ? undefined : { cause });
    this.name = "IncludeError";
    this.chain = chain;
  }
}
