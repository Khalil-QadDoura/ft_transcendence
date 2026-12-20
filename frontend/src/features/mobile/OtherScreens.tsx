import { useContext, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { queryKeys } from "../../api/client";
import { SessionContext } from "../../app/session";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { EmptyState } from "../../components/EmptyState";
import { AccountSettings } from "../account/AccountPages";
import { useAuth } from "../auth/AuthProvider";
import { getConversation } from "../conversations/api";
import { ChatThread } from "../conversations/ChatThread";
import { ConversationList } from "../conversations/ConversationList";
import type { ConversationItem } from "../conversations/types";
import {
  confirmVideoUpload,
  requestVideoUploadUrl,
  uploadVideoWithProgress,
} from "../media/api";
import { MAX_VIDEO_BYTES } from "../media/schemas";
import { VideoResumePage } from "../media/VideoResumePage";
import { LanguageSwitcher } from "../../i18n/LanguageSwitcher";
import {
  BriefcaseIcon,
  ChatIcon,
  DocumentIcon,
  GearIcon,
  ListIcon,
  PeopleIcon,
  PersonIcon,
  ShieldIcon,
} from "./icons";
import { LEAVE_DYNAMIC } from "./bridge";
import { useMobileText } from "./MobileShell";
import { TabHeader } from "./TabShell";
import { writeUiVersion, type Role } from "./storage";
import { TabColumn } from "./SeekerScreens";
import {
  Actions,
  GatePrompt,
  Headline,
  Notice,
  Row,
  Screen,
  Section,
} from "./ui";
import { useWide } from "./useWide";

// Chats: the existing conversation list and thread. Narrow: one at a time like a phone.
// Wide: two panes, the list on the inline-start side and the open thread (or a hint).
export function MobileChats({ role }: { role: Role }) {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  const { id } = useParams();
  const navigate = useNavigate();
  const wide = useWide();
  const [selected, setSelected] = useState<ConversationItem | null>(null);
  const conversationId = id ? Number.parseInt(id, 10) : null;
  // The thread names the other person from its conversation. A chat opened from the list
  // has it already; one opened from HR, an applicant, a link or a reload is loaded by id,
  // so the title is the person's name, not "Direct Conversation".
  const picked = selected?.id === conversationId ? selected : null;
  const loaded = useQuery({
    queryKey: [...queryKeys.chat.conversations, conversationId],
    queryFn: () => getConversation(conversationId!),
    enabled: session === "authenticated" && conversationId !== null && !picked,
    retry: false,
  });
  const conversation = picked ?? loaded.data ?? undefined;
  if (session !== "authenticated")
    return (
      <div className="flex flex-1 flex-col">
        <TabHeader role={role} title={t("chatsTitle")} width="content" />
        <TabColumn>
          <GatePrompt role={role} />
        </TabColumn>
      </div>
    );
  const back = () => void navigate(`/m/${role}/chats`);
  const thread = conversationId ? (
    <ChatThread
      key={conversationId}
      conversationId={conversationId}
      conversation={conversation}
      onBack={back}
    />
  ) : null;
  // The tab header is the page's h1; the list's own title is a section heading here.
  const list = (
    <ConversationList
      titleLevel={2}
      selectedId={conversationId ?? undefined}
      onSelectConversation={(conversation) => {
        setSelected(conversation);
        void navigate(`/m/${role}/chats/${conversation.id}`);
      }}
    />
  );
  if (!wide && thread)
    return (
      <div className="m-reused flex h-[calc(100dvh-4.5rem-env(safe-area-inset-bottom))] flex-col">
        {thread}
      </div>
    );
  if (!wide)
    return (
      <div className="flex flex-1 flex-col">
        <TabHeader role={role} title={t("chatsTitle")} width="full" />
        <div className="m-reused flex-1">{list}</div>
      </div>
    );
  return (
    <div className="flex h-dvh flex-col">
      <TabHeader role={role} title={t("chatsTitle")} width="full" />
      <div className="m-reused flex min-h-0 flex-1" data-testid="chat-panes">
        <div className="w-80 shrink-0 overflow-y-auto border-e border-border bg-surface lg:w-96">
          {list}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          {thread ?? (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState
                icon={<ChatIcon width={32} height={32} />}
                title={t("pickChat")}
                description={t("pickChatHint")}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Settings: language, account, friends, the game, system status, the legal pages, the
// switch back to Classic mode (the only way out of Dynamic mode), and log out.
export function MobileSettings() {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  const auth = useAuth();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  async function logOut() {
    setLeaving(true);
    try {
      await auth.logout();
      void navigate("/m");
    } catch {
      void navigate("/m/login?logout=local");
    } finally {
      setLeaving(false);
    }
  }
  return (
    <Screen title={t("settings")}>
      <h1 className="sr-only">{t("settings")}</h1>
      <Section title={t("language")}>
        <Card className="p-4">
          <LanguageSwitcher />
        </Card>
      </Section>
      <Section title={t("generalSettings")}>
        {session === "authenticated" && (
          <>
            <Row
              icon={<PersonIcon />}
              title={t("accountSettings")}
              to="/m/settings/account"
            />
            <Row icon={<PeopleIcon />} title={t("friends")} to="/m/friends" />
          </>
        )}
        <Row
          icon={<BriefcaseIcon />}
          title={t("game")}
          subtitle={t("gameRules")}
          to={session === "authenticated" ? "/m/game" : "/m/game/rules"}
        />
        {session === "authenticated" && (
          <Row icon={<ListIcon />} title={t("gameRules")} to="/m/game/rules" />
        )}
        <Row icon={<ShieldIcon />} title={t("systemStatus")} to="/m/status" />
        <Row icon={<DocumentIcon />} title={t("termsTitle")} to="/m/terms" />
        <Row icon={<ShieldIcon />} title={t("privacyPolicy")} to="/m/privacy" />
        <Row
          icon={<DocumentIcon />}
          title={t("classicMode")}
          subtitle={t("classicModeHint")}
          onClick={() => {
            writeUiVersion("classic");
            void navigate("/", { state: LEAVE_DYNAMIC });
          }}
        />
      </Section>
      {session === "authenticated" && (
        <Button
          variant="outline"
          size="lg"
          block
          className="text-danger"
          isLoading={leaving}
          onClick={() => void logOut()}
        >
          {t("logOut")}
        </Button>
      )}
    </Screen>
  );
}

export function MobileAccount() {
  const { t } = useMobileText();
  return (
    <Screen
      title={t("accountSettings")}
      fallback="/m/settings"
      classic="page"
      width="wide"
    >
      <AccountSettings />
    </Screen>
  );
}

/** The existing recorder and video list (VideoResumePage), unchanged, in the frame. */
export function MobileVideoRecord() {
  const { t } = useMobileText();
  return (
    <Screen
      title={t("videoTitle")}
      fallback="/m/video"
      classic="page"
      width="wide"
    >
      <VideoResumePage />
    </Screen>
  );
}

function videoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(video.duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    video.src = url;
  });
}

// "Upload video": pick an MP4 (up to 30 s) from the device and upload it with the same
// three calls as the recorder: upload URL, PUT to storage, confirm. The server checks
// the file again; these checks only save a pointless upload.
export function MobileVideoUpload() {
  const { t } = useMobileText();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.type !== "video/mp4" || !/\.mp4$/i.test(file.name))
      return setError(t("videoTypeError"));
    if (file.size === 0 || file.size > MAX_VIDEO_BYTES)
      return setError(t("videoSizeError"));
    let seconds: number;
    try {
      seconds = await videoDuration(file);
    } catch {
      return setError(t("videoTypeError"));
    }
    if (!Number.isFinite(seconds) || seconds < 1 || seconds > 30.5)
      return setError(t("videoLengthError"));
    setProgress(0);
    try {
      const ticket = await requestVideoUploadUrl();
      if (file.size > ticket.max_bytes) throw new Error("too big");
      await uploadVideoWithProgress(ticket.put_url, file, (percent) => {
        if (alive.current) setProgress(percent);
      });
      await confirmVideoUpload({
        object_key: ticket.object_key,
        duration_sec: Math.max(1, Math.min(30, Math.round(seconds))),
        size_bytes: file.size,
        content_type: "video/mp4",
      });
      await cache.invalidateQueries({ queryKey: queryKeys.videos.all });
      if (alive.current) setDone(true);
    } catch {
      if (alive.current) setError(t("videoUploadError"));
    } finally {
      if (alive.current) setProgress(null);
      if (input.current) input.current.value = "";
    }
  }
  return (
    <Screen title={t("videoTitle")} fallback="/m/video" width="centered">
      <Headline>{t("uploadHeadline")}</Headline>
      <p className="m-0 text-base leading-relaxed text-ink-muted">
        {t("uploadHint")}
      </p>
      {progress !== null && (
        <div className="grid gap-2 text-sm" role="status">
          <span>{t("uploading", { percent: progress })}</span>
          <progress className="w-full accent-ink" max={100} value={progress} />
        </div>
      )}
      {error && <Notice>{error}</Notice>}
      {done && <Notice tone="success">{t("uploadDone")}</Notice>}
      <Actions>
        <input
          ref={input}
          type="file"
          accept="video/mp4"
          hidden
          onChange={(event) => void upload(event.target.files?.[0])}
        />
        {done ? (
          <Button size="xl" block onClick={() => void navigate("/m/videos")}>
            {t("manageVideos")}
          </Button>
        ) : (
          <Button
            size="xl"
            block
            disabled={progress !== null}
            onClick={() => input.current?.click()}
          >
            {t("chooseFile")}
          </Button>
        )}
        <Row icon={<GearIcon />} title={t("manageVideos")} to="/m/videos" />
      </Actions>
    </Screen>
  );
}
