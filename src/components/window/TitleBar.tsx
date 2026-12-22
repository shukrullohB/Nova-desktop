import { IconButton } from "@/components/ui/IconButton";
import { StatusIndicator } from "@/components/ui/StatusIndicator";
import { closeWindow, minimizeWindow, startWindowDrag } from "@/features/assistant/windowControls";
import type { AssistantStatus } from "@/types/chat";
import type { Conversation } from "@/types/chat";
import { useEffect, useRef, useState } from "react";
import { AISettingsPanel } from "@/components/settings/AISettingsPanel";
import type { AISettingsResponse, AISettingsUpdate } from "@/features/assistant/aiSettingsApi";

interface TitleBarProps {
  status: AssistantStatus;
  conversations: Conversation[];
  activeConversationId: string;
  isSending: boolean;
  backgroundTransparency: number;
  onBackgroundTransparencyChange: (value: number) => void;
  aiSettings: AISettingsResponse | null;
  aiSettingsLoading: boolean;
  aiSettingsSaving: boolean;
  aiSettingsError: string | null;
  onRefreshAISettings: () => void;
  onApplyAISettings: (settings: AISettingsUpdate) => Promise<boolean>;
  onNewConversation: () => void;
  onSelectConversation: (id: string) => void;
  onClearConversation: (id: string) => boolean;
  onDeleteConversation: (id: string) => boolean;
}

function MinusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2 6h8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function PanelCloseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 4.5h10M6 4.5V3h4v1.5m2.5 0-.6 8.2a1 1 0 0 1-1 .9H5.1a1 1 0 0 1-1-.9l-.6-8.2m3 2.2v4.5m3-4.5v4.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function ChevronDownIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function AppearanceIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 1.5v2M8 12.5v2M1.5 8h2m9 0h2M3.4 3.4l1.4 1.4m6.4 6.4 1.4 1.4m0-9.2-1.4 1.4m-6.4 6.4-1.4 1.4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="8" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function TitleBar({
  status, conversations, activeConversationId, isSending, backgroundTransparency, onBackgroundTransparencyChange, aiSettings, aiSettingsLoading, aiSettingsSaving, aiSettingsError, onRefreshAISettings, onApplyAISettings,
  onNewConversation, onSelectConversation, onClearConversation, onDeleteConversation,
}: TitleBarProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"appearance" | "ai">("appearance");
  const headerRef = useRef<HTMLElement | null>(null);
  const [confirmation, setConfirmation] = useState<
    | { kind: "delete"; conversationId: string; title: string }
    | { kind: "clear"; conversationId: string; title: string }
    | null
  >(null);
  const activeConversationTitle = conversations.find((item) => item.id === activeConversationId)?.title ?? "New chat";
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const deleteRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!confirmation) return;
    cancelRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setConfirmation(null);
      }
      if (event.key === "Tab") {
        const first = cancelRef.current;
        const last = deleteRef.current;
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [confirmation]);

  useEffect(() => {
    if (!settingsOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setSettingsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSettingsOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [settingsOpen]);

  const confirmAction = () => {
    if (!confirmation) return;
    if (confirmation.kind === "delete") onDeleteConversation(confirmation.conversationId);
    else onClearConversation(confirmation.conversationId);
    setConfirmation(null);
  };

  const handleDrag = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("button")) return;
    void startWindowDrag();
  };

  return (
    <header
      ref={headerRef}
      className="relative z-10 flex h-14 shrink-0 select-none items-center justify-between border-b border-nova-border/70 bg-[#141518]/85 px-4"
    >
      <div onMouseDown={handleDrag} className="flex min-w-0 cursor-move items-center gap-3">
        <div className="flex h-7 w-7 items-center justify-center rounded-md border border-nova-border/80 bg-white/[0.03] text-[11px] font-semibold tracking-[0.08em] text-nova-accent">
          N
        </div>
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] font-semibold tracking-[0.18em] text-nova-text">NOVA</span>
            <span className="max-w-[100px] truncate text-[10px] tracking-wide text-nova-dim" title={activeConversationTitle}>{activeConversationTitle}</span>
          </div>
          <div className="mt-0.5">
            <StatusIndicator status={status} />
          </div>
        </div>
      </div>

      <div aria-hidden="true" onMouseDown={handleDrag} className="h-full min-w-2 flex-1 cursor-move" />

      <div className="flex items-center gap-1">
        <button
          type="button"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={onNewConversation}
          aria-label="New chat"
          title="New chat"
          className="rounded-md px-2 py-1 text-[11px] text-nova-muted hover:bg-white/[0.07] hover:text-nova-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-nova-accent/60"
        >
          + New
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={() => {
            setSettingsOpen(false);
            setHistoryOpen((open) => !open);
          }}
          aria-expanded={historyOpen}
          aria-label="Chats, switch conversations"
          title="Switch conversations"
          className="rounded-md px-2 py-1 text-[11px] text-nova-muted hover:bg-white/[0.07] hover:text-nova-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-nova-accent/60"
        >
          <span className="inline-flex items-center gap-1">Chats<ChevronDownIcon /></span>
        </button>
        <IconButton
          label="Settings"
          ariaExpanded={settingsOpen}
          onClick={() => {
            setHistoryOpen(false);
            setSettingsOpen((open) => {
              const next = !open;
              if (next && settingsTab === "ai") onRefreshAISettings();
              return next;
            });
          }}
        >
          <AppearanceIcon />
        </IconButton>
        <IconButton label="Minimize" onClick={() => void minimizeWindow()}>
          <MinusIcon />
        </IconButton>
        <IconButton label="Close" onClick={() => void closeWindow()} variant="danger">
          <CloseIcon />
        </IconButton>
      </div>
      {historyOpen && (
        <div
          onMouseDown={(event) => event.stopPropagation()}
          className="absolute right-1 top-full mt-1 box-border w-[min(270px,calc(100vw-24px))] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-nova-border bg-nova-surface p-2 shadow-window"
          role="dialog"
          aria-label="Chats, switch conversations"
        >
          <div className="mb-1 flex items-center justify-between px-2 py-1">
            <span className="text-[11px] font-medium text-nova-text">Recent chats</span>
            <button type="button" onClick={() => setHistoryOpen(false)} aria-label="Close history" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-nova-muted hover:bg-white/[0.07] hover:text-nova-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-nova-accent/60"><PanelCloseIcon /></button>
          </div>
          <div className="mb-2 rounded-md border border-nova-border/60 bg-white/[0.025] px-2 py-1.5">
            <p className="text-[9px] uppercase tracking-wide text-nova-dim">Active conversation</p>
            <p className="truncate text-[11px] font-medium text-nova-accent" title={activeConversationTitle}>{activeConversationTitle}</p>
          </div>
          <div className="max-h-44 overflow-y-auto">
            {conversations.map((conversation) => (
              <div key={conversation.id} className={`flex min-w-0 items-center gap-1 rounded-lg ${conversation.id === activeConversationId ? "bg-nova-accent/10" : "hover:bg-white/[0.04]"}`}>
                <button
                  type="button"
                  onClick={() => { onSelectConversation(conversation.id); setHistoryOpen(false); }}
                  className={`min-w-0 flex-1 truncate px-2 py-2 text-left text-[11px] ${conversation.id === activeConversationId ? "text-nova-accent" : "text-nova-muted hover:text-nova-text"}`}
                  aria-current={conversation.id === activeConversationId ? "page" : undefined}
                >
                  <span className="block truncate">{conversation.title}</span>
                  {conversation.id === activeConversationId && <span className="mt-0.5 block text-[9px] font-medium uppercase tracking-wide text-nova-accent">Active</span>}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmation({ kind: "delete", conversationId: conversation.id, title: conversation.title })}
                  aria-label={`Delete ${conversation.title}`}
                  title="Delete conversation"
                  className="mr-1 inline-flex h-7 w-7 flex-none items-center justify-center rounded-md text-nova-muted hover:bg-[#a34b4b]/30 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#d07a7a]"
                ><TrashIcon /></button>
              </div>
            ))}
          </div>
          {conversations.length === 0 && <p className="px-2 py-3 text-[11px] text-nova-dim">No conversations yet.</p>}
          <div className="mt-1 border-t border-nova-border/70 pt-1">
            <button type="button" onClick={() => { onNewConversation(); setHistoryOpen(false); }} className="w-full rounded-md px-2 py-1.5 text-left text-[10px] font-medium text-nova-accent hover:bg-nova-accent/10">+ New conversation</button>
            <button
              type="button"
              disabled={isSending}
              onClick={() => {
                const active = conversations.find((conversation) => conversation.id === activeConversationId);
                if (active) setConfirmation({ kind: "clear", conversationId: active.id, title: active.title });
              }}
              className="w-full rounded-md px-2 py-1.5 text-left text-[10px] text-nova-muted hover:bg-white/[0.05] hover:text-nova-text disabled:cursor-not-allowed disabled:opacity-50"
            >Clear current chat</button>
          </div>
        </div>
      )}
      {settingsOpen && !confirmation && (
        <div
          className="absolute right-1 top-full z-20 mt-1 box-border max-h-[min(420px,calc(100vh-80px))] w-[min(300px,calc(100vw-24px))] max-w-[calc(100vw-24px)] overflow-y-auto rounded-xl border border-nova-border bg-nova-surface p-3 shadow-window"
          role="dialog"
          aria-label="NOVA settings"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <div className="mb-3 flex gap-1 border-b border-nova-border/70 pb-2" role="tablist" aria-label="Settings sections">
            <button type="button" role="tab" aria-selected={settingsTab === "appearance"} onClick={() => setSettingsTab("appearance")} className={`rounded-md px-2.5 py-1.5 text-[11px] ${settingsTab === "appearance" ? "bg-white/[0.07] text-nova-text" : "text-nova-muted hover:text-nova-text"}`}>Appearance</button>
            <button type="button" role="tab" aria-selected={settingsTab === "ai"} disabled={aiSettingsSaving} onClick={() => { setSettingsTab("ai"); onRefreshAISettings(); }} className={`rounded-md px-2.5 py-1.5 text-[11px] ${settingsTab === "ai" ? "bg-white/[0.07] text-nova-text" : "text-nova-muted hover:text-nova-text"}`}>AI</button>
          </div>
          {settingsTab === "appearance" ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="nova-transparency" className="text-[11px] font-medium text-nova-text">Background transparency</label>
                <output htmlFor="nova-transparency" className="shrink-0 text-[11px] tabular-nums text-nova-accent">{backgroundTransparency}%</output>
              </div>
              <input
                id="nova-transparency"
                type="range"
                min={0}
                max={50}
                step={5}
                value={backgroundTransparency}
                onChange={(event) => onBackgroundTransparencyChange(Number(event.target.value))}
                aria-label="Background transparency"
                className="nova-transparency-slider mt-2 h-4 w-full cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-nova-dim"><span>Opaque</span><span>Transparent</span></div>
            </div>
          ) : (
            <AISettingsPanel
              settings={aiSettings}
              loading={aiSettingsLoading}
              saving={aiSettingsSaving}
              error={aiSettingsError}
              onRefresh={onRefreshAISettings}
              onApply={onApplyAISettings}
            />
          )}
        </div>
      )}
      {confirmation && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="conversation-confirm-title"
            aria-describedby="conversation-confirm-description"
            className="w-full max-w-[320px] rounded-xl border border-nova-border bg-nova-surface p-4 text-nova-text shadow-window"
          >
            <h2 id="conversation-confirm-title" className="text-[14px] font-semibold">
              {confirmation.kind === "delete" ? "Delete conversation?" : "Clear conversation?"}
            </h2>
            <p id="conversation-confirm-description" className="mt-2 break-words text-[12px] leading-relaxed text-nova-muted">
              {confirmation.kind === "delete"
                ? `Are you sure you want to delete "${confirmation.title}"? This action cannot be undone.`
                : `Clear messages and context in "${confirmation.title}"?`}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                ref={cancelRef}
                type="button"
                onClick={() => setConfirmation(null)}
                className="rounded-lg border border-nova-border bg-nova-bg px-3 py-2 text-[11px] text-nova-muted hover:text-nova-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-nova-accent/60"
              >Cancel</button>
              <button
                ref={deleteRef}
                type="button"
                onClick={confirmAction}
                className="rounded-lg border border-[#754848] bg-[#573638] px-3 py-2 text-[11px] font-medium text-[#ffe8e8] hover:bg-[#674044] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#d07a7a]"
              >{confirmation.kind === "delete" ? "Delete" : "Clear"}</button>
            </div>
          </section>
        </div>
      )}
    </header>
  );
}
