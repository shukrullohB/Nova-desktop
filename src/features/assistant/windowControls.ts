import { getCurrentWindow } from "@tauri-apps/api/window";

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function getAppWindow() {
  return getCurrentWindow();
}

export async function minimizeWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  await getAppWindow().minimize();
}

export async function closeWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  await getAppWindow().close();
}

export async function startWindowDrag(): Promise<void> {
  if (!isTauriRuntime()) return;
  await getAppWindow().startDragging();
}

export type ResizeDirection =
  | "North"
  | "South"
  | "East"
  | "West"
  | "NorthEast"
  | "NorthWest"
  | "SouthEast"
  | "SouthWest";

export async function startWindowResize(direction: ResizeDirection): Promise<void> {
  if (!isTauriRuntime()) return;
  await getCurrentWindow().startResizeDragging(direction);
}
