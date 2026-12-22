import { useState, type CSSProperties } from "react";
import { TitleBar } from "@/components/window/TitleBar";
import { MessageList } from "@/components/chat/MessageList";
import { Composer } from "@/components/chat/Composer";
import { useAssistantChat } from "@/hooks/useAssistantChat";
import { startWindowResize, type ResizeDirection } from "@/features/assistant/windowControls";

const resizeZones: Array<{ direction: ResizeDirection; className: string }> = [
  { direction: "North", className: "inset-x-3 top-0 h-2 cursor-n-resize" },
  { direction: "South", className: "inset-x-3 bottom-0 h-2 cursor-s-resize" },
  { direction: "West", className: "inset-y-3 left-0 w-2 cursor-w-resize" },
  { direction: "East", className: "inset-y-3 right-0 w-2 cursor-e-resize" },
  { direction: "NorthWest", className: "left-0 top-0 h-4 w-4 cursor-nw-resize" },
  { direction: "NorthEast", className: "right-0 top-0 h-4 w-4 cursor-ne-resize" },
  { direction: "SouthWest", className: "bottom-0 left-0 h-4 w-4 cursor-sw-resize" },
  { direction: "SouthEast", className: "bottom-0 right-0 h-4 w-4 cursor-se-resize" },
];

export function App() {
  const [backgroundTransparency, setBackgroundTransparency] = useState(20);
  const {
    conversations, activeConversation, activeConversationId, messages, status, isSending, providerStatus,
    aiSettings, aiSettingsLoading, aiSettingsSaving, aiSettingsError, loadAISettings, applyAISettings,
    createNewConversation, selectConversation, clearConversation, deleteConversation, sendMessage,
  } = useAssistantChat();

  return (
    <div className="relative h-full w-full bg-transparent p-2">
      <div
        className="nova-window-surface flex h-full w-full flex-col overflow-hidden rounded-window backdrop-blur-lg"
        style={{ "--nova-background-opacity": 1 - backgroundTransparency / 100 } as CSSProperties}
      >
        <TitleBar
          status={status}
          conversations={conversations}
          activeConversationId={activeConversationId}
          isSending={isSending}
          backgroundTransparency={backgroundTransparency}
          onBackgroundTransparencyChange={setBackgroundTransparency}
          aiSettings={aiSettings}
          aiSettingsLoading={aiSettingsLoading}
          aiSettingsSaving={aiSettingsSaving}
          aiSettingsError={aiSettingsError}
          onRefreshAISettings={() => void loadAISettings()}
          onApplyAISettings={applyAISettings}
          onNewConversation={createNewConversation}
          onSelectConversation={selectConversation}
          onClearConversation={clearConversation}
          onDeleteConversation={deleteConversation}
        />
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="border-b border-nova-border/40 bg-[#141518]/85 px-4 py-2">
            <p className="text-[11px] leading-relaxed text-nova-dim">
              Conversations stay separate in this session. Choose Mock or Ollama in Settings.
            </p>
          </div>
          <MessageList messages={messages} />
          <Composer key={activeConversation?.id} onSend={sendMessage} disabled={isSending} providerStatus={providerStatus} />
        </div>
      </div>
      {resizeZones.map(({ direction, className }) => (
        <div
          key={direction}
          aria-hidden="true"
          onMouseDown={(event) => {
            if (event.button === 0) void startWindowResize(direction);
          }}
          className={`absolute z-50 ${className}`}
        />
      ))}
    </div>
  );
}
