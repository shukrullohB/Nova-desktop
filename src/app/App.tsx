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
  const { messages, status, activeProvider, sendMessage } = useAssistantChat();

  return (
    <div className="relative h-full w-full bg-transparent p-2">
      <div className="flex h-full w-full flex-col overflow-hidden rounded-window bg-nova-bg/80 backdrop-blur-md">
        <TitleBar status={status} />
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="border-b border-nova-border/40 px-4 py-2">
            <p className="text-[11px] leading-relaxed text-nova-dim">
              A calm workspace for future desktop actions. This build runs locally with no AI provider configured.
            </p>
          </div>
          <MessageList messages={messages} />
          <Composer onSend={sendMessage} disabled={status === "thinking"} provider={activeProvider} />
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
