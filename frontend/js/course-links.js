// Публичные адреса привязаны к постоянным ID из DemoData и DemoGameContent.
// Изменения названия или порядка тем в каталоге не ломают закладки.
const slugs = {
  1: "zakon-oma",
  2: "zakony-kirhgofa",
  3: "zakon-dzhoulya-lenca",
  4: "peremennyy-tok",
  5: "moshchnost-i-diagrammy",
  6: "rezonans",
  7: "transformator",
  8: "trehfaznye-cepi"
};

const publicPaths = new Map();
const apiPaths = new Map();

function register(path, alias) {
  publicPaths.set(path, alias);
  apiPaths.set(alias, path);
}

function contentId(prefix, number) {
  return `${prefix}0000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
}

register(`completion/${contentId(1, 1)}`, "completion/elektrotehnika");
for (const [number, slug] of Object.entries(slugs)) {
  const topic = `topic/${contentId(2, number)}`;
  register(topic, `topic/${slug}`);
  register(`lesson/${contentId(3, number)}`, `lesson/${slug}`);
  register(`${topic}/assessment`, `topic/${slug}/trials`);
  register(`${topic}/assessment/${contentId(4, number * 2 - 1)}`, `topic/${slug}/test`);
  register(`${topic}/assessment/${contentId(4, number * 2)}`, `topic/${slug}/qte`);
}

// Для других курсов сохраняем адрес с идентификатором сервера.
export function courseHref(...parts) {
  const path = parts.map(encodeURIComponent).join("/");
  return "#/" + (publicPaths.get(path) ?? path);
}

export function resolveCourseRoute(parts) {
  const path = parts.join("/");
  const original = apiPaths.get(path);
  const alias = publicPaths.get(path);
  return {
    parts: original ? original.split("/") : parts,
    redirect: alias ? "#/" + alias : null
  };
}
