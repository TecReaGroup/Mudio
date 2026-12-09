import { app, type BrowserWindow } from 'electron';
import { IPC_CHANNEL } from '../../src/shared/contract/mudio-contract';
import { log } from '../log/logger';
import { createAppWindow, type AppWindowChrome } from './app-window';

const LIBRARY_WINDOW_CHROME: AppWindowChrome = {
  size: { width: 1280, height: 800, minWidth: 900, minHeight: 560 },
  backgroundColor: '#e5e4e0',
  // Must match the h-14 title bar in src/shared/ui/browse-shell.tsx.
  titleBarHeight: 56,
  captionSymbolColor: '#1d1d1d',
  viewHash: '',
};

/**
 * The single library window. Closing it, or playing a video, hides it while the app waits in the tray; the player's back
 * button, the tray icon or launching Mudio again brings it back. Only quitting from the tray really closes it.
 *
 * NOTE: Shown directly, never from 'ready-to-show': on Windows that event sometimes never fires at cold start, which left
 * the first launch hidden in the tray. The window background matches the page canvas, so showing before paint cannot flash.
 */
export class LibraryWindow {
  private window: BrowserWindow | null = null;
  private pendingVideoId: string | null = null;
  private isAppQuitting = false;
  private resolveFirstLoad: () => void = () => undefined;
  /** Settles once the first library page has loaded; startup work that would compete with it waits for this. */
  readonly firstLoad = new Promise<void>(resolve => { this.resolveFirstLoad = resolve; });

  constructor() {
    app.on('before-quit', () => { this.isAppQuitting = true; });
  }

  /** Brings the library to the front, opening it if needed. */
  present(): void {
    const window = this.window ?? this.createWindow();
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  }

  /** Steps aside for the player; a closed library stays closed. */
  hide(): void {
    this.window?.hide();
  }

  isOpen(): boolean {
    return this.window !== null;
  }

  /** Hands an OS-opened video to the library, which builds its queue and starts the player; a new library stays hidden. */
  openVideo(videoId: string): void {
    const window = this.window ?? this.createWindow();
    // A renderer still loading cannot receive events yet; it pulls the pending id once mounted.
    if (window.webContents.isLoading()) {
      this.pendingVideoId = videoId;
      return;
    }
    window.webContents.send(IPC_CHANNEL.launchOpenVideo, videoId);
  }

  takePendingVideoId(): string | null {
    const videoId = this.pendingVideoId;
    this.pendingVideoId = null;
    return videoId;
  }

  private createWindow(): BrowserWindow {
    log('info', 'Window', 'Open library window');
    const window = createAppWindow(LIBRARY_WINDOW_CHROME);
    window.webContents.once('did-finish-load', () => this.resolveFirstLoad());
    window.on('close', event => {
      if (this.isAppQuitting) return;
      event.preventDefault();
      this.hide();
    });
    // Windows logoff or shutdown skips before-quit; a vetoed close here would hold the session open.
    window.on('session-end', () => { this.isAppQuitting = true; });
    window.on('closed', () => {
      this.window = null;
      this.pendingVideoId = null;
    });
    this.window = window;
    return window;
  }
}
