// Pure comparison for scripts/api-check.mjs: which changes to the public Convex API break older app builds.
// An API is { "<file:export>": { type, args } }, args being the validator JSON Convex itself exports.

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// An old value still passes the new validator: same validator, a union that only gained members, an object that only
// gained optional fields, or an array of such.
function accepts(oldType, newType) {
  if (same(oldType, newType)) return true;
  if (newType.type === 'union') {
    const members = oldType.type === 'union' ? oldType.value : [oldType];
    return members.every((m) => newType.value.some((n) => accepts(m, n)));
  }
  if (oldType.type !== newType.type) return false;
  if (newType.type === 'array') return accepts(oldType.value, newType.value);
  if (newType.type !== 'object') return false;
  return (
    Object.entries(oldType.value).every(([name, old]) => {
      const now = newType.value[name];
      // Old clients may leave an optional field out, so it has to stay optional.
      return now && (!old.optional || now.optional) && accepts(old.fieldType, now.fieldType);
    }) && Object.entries(newType.value).every(([name, now]) => name in oldType.value || now.optional)
  );
}

function diffArgs(id, oldArgs, newArgs, breaking, info) {
  if (newArgs.type === 'any') return;
  if (oldArgs.type !== 'object' || newArgs.type !== 'object') {
    if (!same(oldArgs, newArgs)) breaking.push(`${id}: args validator changed`);
    return;
  }
  const before = oldArgs.value;
  const after = newArgs.value;
  for (const [name, field] of Object.entries(after)) {
    const old = before[name];
    if (!old) {
      if (field.optional) info.push(`${id}: new optional arg "${name}"`);
      else breaking.push(`${id}: new required arg "${name}"`);
      continue;
    }
    if (old.optional && !field.optional) breaking.push(`${id}: arg "${name}" is now required`);
    if (!accepts(old.fieldType, field.fieldType)) breaking.push(`${id}: arg "${name}" validator changed`);
  }
  for (const name of Object.keys(before)) {
    if (!(name in after)) breaking.push(`${id}: arg "${name}" removed (old clients still send it, Convex rejects extra fields)`);
  }
}

// Modules only admins call (every function starts with requireAdmin): a break there costs released builds nothing,
// so it is listed, not refused (docs/tech/ADMIN.md).
const ADMIN_ONLY = /^(admin|adminContent|ai|inbox|adminSearch|digest|repair|replies):/;

export function diffApi(baseline, current) {
  const all = [];
  const info = [];
  for (const [id, old] of Object.entries(baseline)) {
    const now = current[id];
    const breaking = [];
    if (!now) breaking.push(`${id}: removed, renamed or made internal`);
    else if (now.type !== old.type) breaking.push(`${id}: type changed ${old.type} -> ${now.type}`);
    else diffArgs(id, old.args, now.args, breaking, info);
    if (ADMIN_ONLY.test(id)) info.push(...breaking.map((b) => `${b} (admin only)`));
    else all.push(...breaking);
  }
  for (const id of Object.keys(current)) if (!baseline[id]) info.push(`${id}: new ${current[id].type}`);
  return { breaking: all, info };
}

/** HTTP routes as 'METHOD /path': one gone (removed, renamed or method changed) breaks the callers out there. */
export function diffRoutes(baseline, current) {
  const now = new Set(current);
  const before = new Set(baseline);
  return {
    breaking: baseline.filter((r) => !now.has(r)).map((r) => `http ${r}: route removed, renamed or method changed`),
    info: current.filter((r) => !before.has(r)).map((r) => `http ${r}: new route`),
  };
}
