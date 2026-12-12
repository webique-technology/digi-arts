import Link from "next/link";
import { getPublic } from "@/lib/api";
import { SITE_INFO } from "@/data/site";

export default async function AnnouncementBar() {
  const res = await getPublic("/settings/announcement", 60);
  const a = res?.data || { enabled: true, message: SITE_INFO.announcement };
  if (!a.enabled || !a.message) return null;

  const text = `${a.link_text || "Shop now"} →`;
  const link = !a.link ? null : a.link.startsWith("/") ? (
    <Link href={a.link} className="announcement__link">{text}</Link>
  ) : (
    <a href={a.link} className="announcement__link" target="_blank" rel="noopener noreferrer">{text}</a>
  );

  return (
    <div className="announcement">
      <span>{a.message}</span>
      {link}
    </div>
  );
}
