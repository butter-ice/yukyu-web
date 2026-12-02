import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { ThemeTokens } from '../themes/themeTokens';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg"
      role="status"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>オフライン動作中（端末内データを使用）</span>
    </div>
  );
};

export const PWAInstallButton: React.FC<{ tokens: ThemeTokens; compact?: boolean }> = ({
  tokens,
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex min-h-[48px] items-center justify-center gap-2 px-4 py-2 text-sm font-bold transition active:scale-[0.98]"
        style={{
          backgroundColor: tokens.primary,
          color: tokens.primaryTextOnPrimary,
          borderRadius: `${tokens.btnRadiusPx}px`,
        }}
      >
        <Download className="h-4 w-4" />
        <span>{compact ? 'インストール' : 'ホーム画面にインストール（PWA）'}</span>
      </button>
    );
  }

  if (isIOS || !compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold transition active:scale-[0.98]"
          style={{
            backgroundColor: tokens.subBoxBackground,
            color: tokens.textPrimary,
            borderColor: tokens.outline,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        >
          <Smartphone className="h-4 w-4" style={{ color: tokens.primary }} />
          <span>iPhone「ホーム画面に追加」手順を見る</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div
              className="w-full max-w-sm border p-5 shadow-2xl"
              style={{
                backgroundColor: tokens.surface,
                color: tokens.textPrimary,
                borderColor: tokens.outline,
                borderRadius: `${tokens.cardRadiusPx}px`,
              }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">iPhone ホーム画面に追加</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-12 w-12 items-center justify-center rounded-full"
                  aria-label="閉じる"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2.5 text-sm leading-relaxed" style={{ color: tokens.textSecondary }}>
                <li className="flex items-start gap-2">
                  <span className="font-bold" style={{ color: tokens.primary }}>1.</span>
                  <span>
                    Safari 下部ツールバーの <Share className="inline h-4 w-4" /> <strong>共有</strong> ボタンをタップします。
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold" style={{ color: tokens.primary }}>2.</span>
                  <span>
                    メニューを下にスクロールし、<strong>「ホーム画面に追加」</strong>をタップします。
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold" style={{ color: tokens.primary }}>3.</span>
                  <span>
                    右上の<strong>「追加」</strong>を押すと、オフラインでも使えるアプリとして起動できます。
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 flex min-h-[48px] w-full items-center justify-center font-bold"
                style={{
                  backgroundColor: tokens.primary,
                  color: tokens.primaryTextOnPrimary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                閉じる
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
