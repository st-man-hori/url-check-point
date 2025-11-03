import type { CheckPoint, StorageData } from './content';

// DOM要素
const addBtn = document.getElementById('addBtn') as HTMLButtonElement;
const formSection = document.getElementById('formSection') as HTMLDivElement;
const formTitle = document.getElementById('formTitle') as HTMLDivElement;
const checkpointForm = document.getElementById('checkpointForm') as HTMLFormElement;
const cancelBtn = document.getElementById('cancelBtn') as HTMLButtonElement;
const editIdInput = document.getElementById('editId') as HTMLInputElement;
const urlInput = document.getElementById('url') as HTMLInputElement;
const titleInput = document.getElementById('title') as HTMLInputElement;
const messageInput = document.getElementById('message') as HTMLTextAreaElement;
const displayModeInput = document.getElementById('displayMode') as HTMLSelectElement;
const checkpointList = document.getElementById('checkpointList') as HTMLDivElement;

// フォームの表示/非表示
addBtn.addEventListener('click', () => {
  formTitle.textContent = 'チェックポイントを追加';
  editIdInput.value = '';
  checkpointForm.reset();
  formSection.classList.add('active');
  urlInput.focus();
});

cancelBtn.addEventListener('click', () => {
  formSection.classList.remove('active');
  checkpointForm.reset();
  editIdInput.value = '';
});

// チェックポイントの保存（新規作成または編集）
checkpointForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const url = urlInput.value.trim();
  const title = titleInput.value.trim() || undefined; // 空欄ならundefined
  const message = messageInput.value.trim();
  const displayMode = displayModeInput.value as 'once' | 'reload' | 'hourly';
  const editId = editIdInput.value;
  
  if (!url || !message) return;
  
  const result = await chrome.storage.sync.get(['checkpoints']);
  const checkpoints: CheckPoint[] = result.checkpoints || [];
  
  if (editId) {
    // 編集モード
    const index = checkpoints.findIndex(cp => cp.id === editId);
    if (index !== -1) {
      checkpoints[index] = {
        ...checkpoints[index],
        url,
        title,
        message,
        displayMode
      };
    }
  } else {
    // 新規作成モード
    const newCheckpoint: CheckPoint = {
      id: Date.now().toString(),
      url,
      title,
      message,
      enabled: true,
      displayMode: displayMode
    };
    checkpoints.push(newCheckpoint);
  }
  
  await chrome.storage.sync.set({ checkpoints });
  
  formSection.classList.remove('active');
  checkpointForm.reset();
  editIdInput.value = '';
  
  loadCheckpoints();
});

// チェックポイントの読み込みと表示
async function loadCheckpoints() {
  const result = await chrome.storage.sync.get(['checkpoints']);
  const checkpoints: CheckPoint[] = result.checkpoints || [];
  
  if (checkpoints.length === 0) {
    checkpointList.innerHTML = '<div class="empty-state">チェックポイントが登録されていません</div>';
    return;
  }
  
  const getDisplayModeLabel = (mode: string) => {
    switch (mode) {
      case 'reload': return '🔄 リロードごと';
      case 'hourly': return '⏰ 1時間ごと';
      case 'once': return '1度だけ';
      default: return '1度だけ';
    }
  };
  
  const listHtml = checkpoints.map(checkpoint => `
    <div class="checkpoint-item">
      <div class="checkpoint-info">
        <div class="checkpoint-url">${escapeHtml(checkpoint.url)}</div>
        ${checkpoint.title ? `<div class="checkpoint-title">📌 ${escapeHtml(checkpoint.title)}</div>` : ''}
        <div class="checkpoint-message">${escapeHtml(checkpoint.message)}</div>
        <div class="checkpoint-mode">${getDisplayModeLabel(checkpoint.displayMode || 'once')}</div>
      </div>
      <div class="checkpoint-actions">
        <label class="toggle-switch">
          <input type="checkbox" ${checkpoint.enabled ? 'checked' : ''} data-id="${checkpoint.id}" class="toggle-checkbox">
          <span class="slider"></span>
        </label>
        <button class="edit-btn" data-id="${checkpoint.id}">編集</button>
        <button class="reset-btn" data-id="${checkpoint.id}">リセット</button>
        <button class="delete-btn" data-id="${checkpoint.id}">削除</button>
      </div>
    </div>
  `).join('');
  
  checkpointList.innerHTML = `<ul class="checkpoint-list">${listHtml}</ul>`;
  
  // イベントリスナーの設定
  document.querySelectorAll('.toggle-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', toggleCheckpoint);
  });
  
  document.querySelectorAll('.edit-btn').forEach(btn => {
    btn.addEventListener('click', editCheckpoint);
  });
  
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', deleteCheckpoint);
  });
  
  document.querySelectorAll('.reset-btn').forEach(btn => {
    btn.addEventListener('click', resetCheckpoint);
  });
}

// チェックポイントの有効/無効切り替え
async function toggleCheckpoint(e: Event) {
  const target = e.target as HTMLInputElement;
  const id = target.dataset.id;
  
  const result = await chrome.storage.sync.get(['checkpoints']);
  const checkpoints: CheckPoint[] = result.checkpoints || [];
  
  const checkpoint = checkpoints.find(cp => cp.id === id);
  if (checkpoint) {
    checkpoint.enabled = target.checked;
    await chrome.storage.sync.set({ checkpoints });
  }
}

// チェックポイントの編集
async function editCheckpoint(e: Event) {
  const target = e.target as HTMLButtonElement;
  const id = target.dataset.id;
  
  const result = await chrome.storage.sync.get(['checkpoints']);
  const checkpoints: CheckPoint[] = result.checkpoints || [];
  
  const checkpoint = checkpoints.find(cp => cp.id === id);
  if (!checkpoint) return;
  
  // フォームに値をセット
  formTitle.textContent = 'チェックポイントを編集';
  editIdInput.value = checkpoint.id;
  urlInput.value = checkpoint.url;
  titleInput.value = checkpoint.title || '';
  messageInput.value = checkpoint.message;
  displayModeInput.value = checkpoint.displayMode || 'once';
  
  // フォームを表示してスクロール
  formSection.classList.add('active');
  formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  urlInput.focus();
}

// チェックポイントの削除
async function deleteCheckpoint(e: Event) {
  const target = e.target as HTMLButtonElement;
  const id = target.dataset.id;
  
  if (!confirm('このチェックポイントを削除しますか?')) return;
  
  const result = await chrome.storage.sync.get(['checkpoints', 'shownPopups']);
  const checkpoints: CheckPoint[] = result.checkpoints || [];
  const shownPopups: Record<string, number> = result.shownPopups || {};
  
  const newCheckpoints = checkpoints.filter(cp => cp.id !== id);
  
  // この チェックポイントに関連する表示履歴も削除
  const newShownPopups: Record<string, number> = {};
  for (const key in shownPopups) {
    if (!key.startsWith(`${id}_`)) {
      newShownPopups[key] = shownPopups[key];
    }
  }
  
  await chrome.storage.sync.set({ 
    checkpoints: newCheckpoints,
    shownPopups: newShownPopups
  });
  
  loadCheckpoints();
}

// チェックポイントの表示履歴をリセット
async function resetCheckpoint(e: Event) {
  const target = e.target as HTMLButtonElement;
  const id = target.dataset.id;
  
  if (!confirm('このチェックポイントの表示履歴をリセットしますか?\n次回アクセス時に再度ポップアップが表示されます。')) return;
  
  const result = await chrome.storage.sync.get(['shownPopups']);
  const shownPopups: Record<string, number> = result.shownPopups || {};
  
  // このチェックポイントに関連する表示履歴を削除
  const newShownPopups: Record<string, number> = {};
  for (const key in shownPopups) {
    if (!key.startsWith(`${id}_`)) {
      newShownPopups[key] = shownPopups[key];
    }
  }
  
  await chrome.storage.sync.set({ shownPopups: newShownPopups });
  
  alert('表示履歴をリセットしました');
}

// HTMLエスケープ
function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 初期読み込み
loadCheckpoints();
