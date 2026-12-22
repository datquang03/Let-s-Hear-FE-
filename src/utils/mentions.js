const pattern = /(?<![\p{L}\p{N}_@])@(?:\{([^{}\r\n]{1,30})\}|([\p{L}\p{M}\p{N}_-]+(?:\.[\p{L}\p{M}\p{N}_-]+)*))/gu;

function inUrl(text, start) {
  const prefix = text.slice(0,start).match(/\S*$/u)[0];
  return /(?:\/\/|www\.|[\w-]+\.[a-z]{2,}[/?#]|mailto:)/iu.test(prefix);
}

export function mentionCount(text) {
  const names = new Set();
  for (const m of text.matchAll(pattern)) {
    if (!inUrl(text,m.index)) names.add(m[1] ?? m[2]);
  }
  return names.size;
}

export function queryAt(value, caret) {
  if (!Number.isInteger(caret) || caret < 1 || caret > value.length) return null;
  const match = /(?<![\p{L}\p{N}_@])@\{?([\p{L}\p{M}\p{N}_.-]+(?: [\p{L}\p{M}\p{N}_.-]+)*)$/u.exec(value.slice(0,caret));
  if (!match || match[1].length > 30 || inUrl(value,match.index)) return null;
  return { q:match[1], start:match.index, end:caret };
}

export function tag(name) {
  return /^[\p{L}\p{N}\p{M}_-]+(?:\.[\p{L}\p{N}\p{M}_-]+)*$/u.test(name) ? "@"+name : "@{"+name+"}";
}

export function insertMention(value, range, name) {
  const closeBrace = value.startsWith("@{",range.start) && value[range.end] === "}";
  const tail = value.slice(range.end + Number(closeBrace));
  const before = value.slice(0,range.start) + tag(name) + (/^[\s.,;:!?)}\]]/u.test(tail) ? "" : " ");
  const text = before + tail;
  if (text.length > 2000) return { error:"Bình luận không được vượt quá 2.000 ký tự." };
  if (mentionCount(text) > 5) return { error:"Chỉ được nhắc tối đa 5 tài khoản khác nhau." };
  return { text, caret:before.length };
}

export function resolvedTags(content, mentions) {
  if (!Array.isArray(mentions)) return [];
  let cursor = 0;
  return mentions.filter(Boolean).sort((a,b) => a.start-b.start).filter(({user,username,start,end}) => {
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < cursor || end <= start ||
      end > content.length || typeof user !== "string" || !user || typeof username !== "string" || !username || inUrl(content,start)) return false;
    const token = content.slice(start,end);
    if (token !== "@"+username && token !== "@{"+username+"}") return false;
    cursor = end;
    return true;
  });
}
