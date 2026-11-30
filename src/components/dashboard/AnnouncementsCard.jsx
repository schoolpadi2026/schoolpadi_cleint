import { Link } from "@tanstack/react-router";
import { Megaphone } from "lucide-react";

export default function AnnouncementsCard({ items, source }) {
  return (
    <div className="sp-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-accent" />
          <h2 className="font-heading text-[15px] font-bold tracking-tight text-slate-900">
            Announcements
          </h2>
          {source ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{source}</span> : null}
        </div>
        <Link
          to="/announcements"
          className="text-[12px] font-semibold text-primary hover:underline"
        >
          All
        </Link>
      </div>
      <ul className="mt-3 space-y-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="border-b border-border/70 pb-3 last:border-0 last:pb-0"
          >
            <p className="text-[13px] font-semibold leading-snug text-slate-900">
              {item.title}
            </p>
            <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">
              {item.body}
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {item.audience}
              </span>
              <span className="text-[10px] text-slate-400">{item.date}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
