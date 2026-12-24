const INCLUDE = /^\{\{include (\S+)\}\}$/;

export function parseTemplate(text) {
  return text.split("\n").map((line) => {
    const match = INCLUDE.exec(line);
    return match ? { include: match[1] } : { text: line };
  });
}

export function fill(line, values) {
  return line.replace(/\{\{(\w+)\}\}/g, (whole, key) => (Object.hasOwn(values, key) ? String(values[key]) : whole));
}

export async function loadTemplate(disk, path) {
  return parseTemplate(await disk.read(path));
}
