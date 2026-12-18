export function normalizeSearch(value) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

export function searchAliases(value) {
  const search = normalizeSearch(value);
  if (/fill(\s+in)?\s+(the\s+)?blank(s)?/.test(search)) {
    return ["fill blank", "fill in the blank", "fill in the blanks", "fill_blank", "fillblank"];
  }
  if (/true\s*(\/|or)?\s*false/.test(search) || search === "tf") {
    return ["true false", "true or false", "true/false", "true_false"];
  }
  if (/short\s*[_ ]?answer/.test(search)) {
    return ["short answer", "short_answer"];
  }
  if (/(multiple\s*choice|\bmcq\b)/.test(search)) {
    return ["multiple choice", "mcq"];
  }
  return [search];
}

export function matchesSearch(item, query, extraText = []) {
  if (!normalizeSearch(query)) return true;
  const aliases = searchAliases(query);
  const haystack = normalizeSearch([
    item.title,
    item.prompt,
    item.subject,
    item.category,
    item.quiz?.title,
    item.quiz?.subject,
    item.quiz?.category,
    item.type,
    item.type?.replace(/_/g, " "),
    ...extraText,
  ].filter(Boolean).join(" "));
  return aliases.some((alias) => haystack.includes(normalizeSearch(alias)));
}

export const QUESTION_TYPE_CHIPS = [
  { label: "MCQ", query: "mcq" },
  { label: "True / False", query: "true or false" },
  { label: "Fill Blank", query: "fill in the blanks" },
  { label: "Short Answer", query: "short answer" },
];
