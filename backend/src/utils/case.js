function snakeToCamelKey(key) {
  return key.replace(/_([a-z0-9])/g, (_, char) => char.toUpperCase());
}

export function toCamelCase(value) {
  if (Array.isArray(value)) {
    return value.map((item) => toCamelCase(item));
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value && typeof value === "object") {
    const result = {};
    for (const [key, val] of Object.entries(value)) {
      result[snakeToCamelKey(key)] = toCamelCase(val);
    }
    return result;
  }
  return value;
}
