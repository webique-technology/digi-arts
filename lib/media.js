const YOUTUBE = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i;
const VIDEO_FILE = /\.(mp4|webm|ogg|mov)(\?.*)?$/i;

export const youtubeId = (url = "") => String(url).match(YOUTUBE)?.[1] || null;

/** "youtube" | "video" | "image" for a stored media path or pasted link */
export const mediaKind = (url = "", type) => {
  if (youtubeId(url)) return "youtube";
  if (type === "video" || VIDEO_FILE.test(url)) return "video";
  return "image";
};

export const youtubeThumb = (url) => {
  const id = youtubeId(url);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "";
};

export const youtubeEmbed = (url) => {
  const id = youtubeId(url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : "";
};

export const isHttpUrl = (s = "") => {
  try {
    return /^https?:$/.test(new URL(s.trim()).protocol);
  } catch {
    return false;
  }
};
