// Pure comparison for scripts/api-check.mjs: which changes to the public Convex API break older app builds.
// An API is { "<file:export>": { type, args } }, args being the validator JSON Convex itself exports.

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// An old value still passes the new validator: same validator, or a union that only gained members.
function accepts(oldType, newType) {
  if (same(oldType, newType)) return true;
  if (newType.type !== 'union') return false;
  const members = oldType.type === 'union' ? oldType.value : [oldType];
  return members.every((m) => newType.value.some((n) => same(m, n)));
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

export function diffApi(baseline, current) {
  const breaking = [];
  const info = [];
  for (const [id, old] of Object.entries(baseline)) {
    const now = current[id];
    if (!now) breaking.push(`${id}: removed, renamed or made internal`);
    else if (now.type !== old.type) breaking.push(`${id}: type changed ${old.type} -> ${now.type}`);
    else diffArgs(id, old.args, now.args, breaking, info);
  }
  for (const id of Object.keys(current)) if (!baseline[id]) info.push(`${id}: new ${current[id].type}`);
  return { breaking, info };
}
