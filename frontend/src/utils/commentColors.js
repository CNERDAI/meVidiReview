export const COMMENT_USER_COLORS = [
  { bgClass: 'bg-indigo-500', marker: '#6366f1' },
  { bgClass: 'bg-amber-500', marker: '#f59e0b' },
  { bgClass: 'bg-emerald-500', marker: '#10b981' },
  { bgClass: 'bg-rose-500', marker: '#f43f5e' },
  { bgClass: 'bg-cyan-500', marker: '#06b6d4' },
  { bgClass: 'bg-violet-500', marker: '#8b5cf6' },
];

export function getCommentUserKey(comment) {
  return String(comment?.user_id ?? comment?.author_name ?? 'unknown');
}

export function buildCommentColorMap(comments = []) {
  const colorMap = {};
  let colorIdx = 0;

  for (const comment of comments) {
    const key = getCommentUserKey(comment);
    if (!(key in colorMap)) {
      colorMap[key] = COMMENT_USER_COLORS[colorIdx % COMMENT_USER_COLORS.length];
      colorIdx++;
    }
  }

  return colorMap;
}
