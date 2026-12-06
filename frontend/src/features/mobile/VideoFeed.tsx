import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { buttonClasses, type ButtonVariant } from "../../components/Button";
import { SoundOffIcon } from "./icons";
import { useMobileText } from "./MobileShell";

export interface FeedVideo {
  key: string;
  src: string;
  /** Caption; sample videos may have none. */
  name?: string | null;
  position?: string | null;
}

// A vertical swipe feed: one video per screen (CSS scroll-snap), autoplay muted, looped.
// Tapping a video turns the sound on or off for the whole feed. Only the video on screen
// plays when the browser supports IntersectionObserver.
//
// Narrow: the video fills the feed and the actions float over it at the inline end.
// Wide (md, 768px): each slide keeps the full feed height, the video is a centered 9:16
// frame, and the actions stand beside it. The backdrop is the ink token; the caption sits
// on an ink gradient so the paper-colored text stays readable on any video.
export function VideoFeed({
  videos,
  label,
  actions,
  captionClassName = "pb-6",
}: {
  videos: FeedVideo[];
  label: string;
  actions?: (video: FeedVideo) => ReactNode;
  /** Bottom space of the caption, e.g. to clear buttons laid over the feed. */
  captionClassName?: string;
}) {
  const [muted, setMuted] = useState(true);
  if (!videos.length) return null;
  return (
    <div
      className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain bg-ink [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="region"
      aria-label={label}
    >
      {videos.map((video, index) => (
        <Slide
          key={video.key}
          video={video}
          number={index + 1}
          muted={muted}
          onToggleSound={() => setMuted((value) => !value)}
          actions={actions?.(video)}
          captionClassName={captionClassName}
        />
      ))}
    </div>
  );
}

function Slide({
  video,
  number,
  muted,
  onToggleSound,
  actions,
  captionClassName,
}: {
  video: FeedVideo;
  number: number;
  muted: boolean;
  onToggleSound: () => void;
  actions?: ReactNode;
  captionClassName: string;
}) {
  const { t } = useMobileText();
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.muted = muted;
  }, [muted]);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6)
          // play() rejects when the browser blocks autoplay: the video then waits for a tap.
          void element.play().catch(() => undefined);
        else element.pause();
      },
      { threshold: [0, 0.6, 1] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <section className="relative flex h-full snap-start snap-always items-center justify-center gap-6 overflow-hidden md:py-4">
      <div
        className="relative h-full w-full overflow-hidden bg-ink md:aspect-9/16 md:w-auto md:max-w-full md:rounded-xl"
        data-testid="video-frame"
      >
        <video
          ref={ref}
          className="absolute inset-0 size-full object-cover"
          src={video.src}
          aria-label={
            video.name
              ? t("videoOf", { name: video.name })
              : t("videoNumber", { number })
          }
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />
        <button
          type="button"
          className="absolute inset-0 z-10 cursor-pointer"
          aria-label={t(muted ? "unmute" : "mute")}
          aria-pressed={!muted}
          onClick={onToggleSound}
          data-testid="sound-toggle"
        >
          {muted && (
            <span className="absolute end-4 top-20 inline-flex rounded-full bg-ink/60 p-2 text-paper">
              <SoundOffIcon />
            </span>
          )}
        </button>
        {(video.name || video.position) && (
          <div
            className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-linear-to-t from-ink/90 via-ink/50 to-transparent ps-5 pe-24 pt-20 text-paper md:pe-5 ${captionClassName}`}
            data-testid="caption"
          >
            {video.name && (
              <p className="m-0 text-xl font-bold">
                <bdi>{video.name}</bdi>
              </p>
            )}
            {video.position && (
              <p className="m-0 mt-0.5 text-base">
                <bdi>{video.position}</bdi>
              </p>
            )}
          </div>
        )}
      </div>
      {actions && (
        <div className="absolute end-4 bottom-6 z-30 flex flex-col gap-4 md:static md:self-end md:pb-8">
          {actions}
        </div>
      )}
    </section>
  );
}

/**
 * A big round quick action next to a video (shared Button look, iconLg size) with a short
 * caption under it. `to` makes it a link, `onClick` a button.
 */
export function FeedAction({
  label,
  icon,
  variant = "secondary",
  to,
  onClick,
  disabled,
}: {
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const classes = `${buttonClasses({ variant, size: "iconLg" })} shadow-lg`;
  return (
    <div className="flex flex-col items-center gap-1">
      {to ? (
        <Link className={classes} to={to} aria-label={label}>
          {icon}
        </Link>
      ) : (
        <button
          type="button"
          className={classes}
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
        >
          {icon}
        </button>
      )}
      <span className="text-xs font-semibold text-paper" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}
