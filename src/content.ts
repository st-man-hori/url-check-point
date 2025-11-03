// ストレージから設定された URL とメッセージを取得
export type DisplayMode = 'once' | 'reload' | 'hourly';

export interface CheckPoint {
  id: string;
  url: string;
  title?: string;
  message: string;
  enabled: boolean;
  displayMode: DisplayMode;
}

export interface StorageData {
  checkpoints: CheckPoint[];
  shownPopups: Record<string, number>;
}

// 現在のURLがチェックポイントに該当するか確認
async function checkCurrentUrl(): Promise<void> {
  const currentUrl = window.location.href;
  
  const result = await chrome.storage.sync.get(['checkpoints', 'shownPopups']);
  const checkpoints: CheckPoint[] = result.checkpoints || [];
  const shownPopups: Record<string, number> = result.shownPopups || {};
  
  for (const checkpoint of checkpoints) {
    if (!checkpoint.enabled) continue;
    
    if (urlMatches(currentUrl, checkpoint.url)) {
      const key = `${checkpoint.id}_${currentUrl}`;
      const now = Date.now();
      const lastShownTime = shownPopups[key] || 0;
      
      const displayMode = checkpoint.displayMode || 'reload';
      
      let shouldShow = false;
      
      switch (displayMode) {
        case 'reload':
          shouldShow = true;
          break;
        case 'hourly':
          const oneHour = 60 * 60 * 1000;
          shouldShow = (now - lastShownTime) >= oneHour;
          break;
        case 'once':
        default:
          shouldShow = lastShownTime === 0;
          break;
      }
      
      if (shouldShow) {
        showPopup(checkpoint.title, checkpoint.message, displayMode);
        
        shownPopups[key] = now;
        await chrome.storage.sync.set({ shownPopups });
        break;
      }
    }
  }
}

// URLパターンマッチング（ワイルドカードをサポート）
function urlMatches(currentUrl: string, pattern: string): boolean {
  if (currentUrl === pattern) return true;
  
  const regexPattern = pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  
  const regex = new RegExp(`^${regexPattern}$`);
  return regex.test(currentUrl);
}

// SweetAlert2をインポート
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';

// HTMLエスケープ関数
function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// SweetAlert2風のポップアップを表示
function showPopup(customTitle: string | undefined, message: string, displayMode: DisplayMode): void {
  let title = customTitle ? escapeHtml(customTitle) : '';

  const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');

  Swal.fire({
    title: title,
    html: safeMessage,
    confirmButtonText: 'OK',
    confirmButtonColor: '#3085d6',
    footer: '<div style="color: #999; font-size: 12px;">Chrome拡張機能「URL Check Point」によるリマインダー</div>',
    customClass: {
      container: 'url-checkpoint-swal',
      popup: 'url-checkpoint-popup'
    },
    backdrop: true,
    allowOutsideClick: true,
    allowEscapeKey: true
  });
}

// ページ読み込み時にチェック
checkCurrentUrl();
