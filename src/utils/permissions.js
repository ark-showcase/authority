export function permissionKey(permission) {
  return `${permission.resource}:${permission.action}`;
}

export function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))];
}
