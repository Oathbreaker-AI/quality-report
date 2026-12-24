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

export function loadTemplate(disk, path, callback) {
  let called = false;
  const once = (error, result) => {
    if (called) return;
    called = true;
    callback(error, result);
  };
  try {
    disk.read(path, (error, text) => (error ? once(error) : once(null, parseTemplate(text))));
  } catch (error) {
    once(error);
  }
}
