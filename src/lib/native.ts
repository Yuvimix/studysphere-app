'use client';

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      App?: {
        addListener: (
          event: 'backButton' | 'appUrlOpen',
          cb: (data: { url?: string; canGoBack?: boolean }) => void,
        ) => Promise<{ remove: () => void }>;
        exitApp: () => void;
      };
      Browser?: {
        open: (opts: { url: string }) => Promise<void>;
        close: () => Promise<void>;
      };
      StatusBar?: {
        setStyle: (opts: { style: 'LIGHT' | 'DARK' }) => Promise<void>;
        setBackgroundColor: (opts: { color: string }) => Promise<void>;
      };
    };
  };
}

export const NATIVE_AUTH_CALLBACK = 'app.studysphere.android://auth';

export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as CapacitorWindow).Capacitor?.isNativePlatform?.());
}

export function getCapacitorPlugins() {
  if (typeof window === 'undefined') return undefined;
  return (window as CapacitorWindow).Capacitor?.Plugins;
}

export async function openNativeOAuthUrl(url: string): Promise<boolean> {
  const browser = getCapacitorPlugins()?.Browser;
  if (!browser) return false;
  await browser.open({ url });
  return true;
}

export async function closeNativeBrowser(): Promise<void> {
  const browser = getCapacitorPlugins()?.Browser;
  if (!browser) return;
  try {
    await browser.close();
  } catch {
    // Already closed
  }
}

export async function syncNativeStatusBar(theme: 'light' | 'dark'): Promise<void> {
  const sb = getCapacitorPlugins()?.StatusBar;
  if (!sb) return;
  try {
    await sb.setStyle({ style: theme === 'dark' ? 'DARK' : 'LIGHT' });
    await sb.setBackgroundColor({ color: theme === 'dark' ? '#07111c' : '#eaf2fa' });
  } catch {
    // Unsupported platform
  }
}
