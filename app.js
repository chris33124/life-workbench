(() => {
  const $ = id => document.getElementById(id);
  const status = message => { $('status').textContent = message; };
  let currentUrl;
  const database = new Promise((resolve, reject) => {
    const request = indexedDB.open('personal-life-workbench-phone', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  async function readFile() {
    const db = await database;
    return new Promise((resolve, reject) => {
      const request = db.transaction('files').objectStore('files').get('workbench');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function saveFile(html) {
    const db = await database;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('files', 'readwrite');
      transaction.objectStore('files').put(html, 'workbench');
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  }
  function showFile(html, manual = false) {
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    $('app').src = currentUrl;
    $('setup').style.display = 'none';
    $('app').style.display = 'block';
    $('switch').style.display = manual ? 'block' : 'none';
  }
  function bytes(value) {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), x => x.charCodeAt(0));
  }
  async function unlock(value) {
    const code = String(value || '').trim();
    if (!code) { status('请使用完整专属链接打开，或粘贴解锁码。'); return; }
    status('正在本机解锁账单…');
    try {
      const keyBytes = bytes(code);
      if (keyBytes.length !== 32) throw new Error('解锁码格式不正确');
      const response = await fetch('./workbench.enc.json');
      if (!response.ok) throw new Error('账单文件暂时无法下载');
      const payload = await response.json();
      if (payload.v !== 1) throw new Error('账单版本不匹配');
      const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
      const clear = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes(payload.iv)}, key, bytes(payload.data));
      const html = new TextDecoder().decode(clear);
      if (!html.includes('id="ledger"') || !html.includes('人生工作台')) throw new Error('账单文件不完整');
      localStorage.setItem('life-workbench-key-v1', code);
      showFile(html);
    } catch (error) {
      console.error('本机解锁失败', error);
      status('无法打开：' + (error.message === 'The operation failed for an operation-specific reason' ? '解锁码不正确' : error.message));
    }
  }
  $('unlock').addEventListener('click', () => unlock($('key').value));
  $('key').addEventListener('keydown', event => { if (event.key === 'Enter') unlock($('key').value); });
  $('choose').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', async () => {
    const file = $('file').files[0];
    if (!file) return;
    try {
      if (file.size > 10000000) throw new Error('文件超过 10 MB。');
      const html = await file.text();
      if (!html.includes('id="ledger"') || !html.includes('人生工作台')) {
        throw new Error('请选择现有的「个人工作台-年度消费.html」。');
      }
      await saveFile(html);
      showFile(html, true);
    } catch (error) { status('导入失败：' + error.message); }
    $('file').value = '';
  });
  $('switch').addEventListener('click', () => {
    $('app').style.display = 'none';
    $('setup').style.display = 'grid';
    $('switch').style.display = 'none';
    status('选择新的工作台文件，原有手机记录仍保留。');
  });
  let recognitionQueue = Promise.resolve();
  window.addEventListener('message', async event => {
    if(event.source !== $('app').contentWindow || event.origin !== location.origin || event.data?.type !== 'life-meal-recognize') return;
    const source = event.source, origin = event.origin, image = event.data.image, requestId = event.data.requestId;
    recognitionQueue = recognitionQueue.then(async () => {
      try {
        const { recognizeMeal } = await import('./food-ai.mjs');
        const suggestions = await recognizeMeal(image);
        source.postMessage({type:'life-meal-result', requestId, suggestions}, origin);
      } catch (error) {
        console.error('本机识别失败', error);
        source.postMessage({type:'life-meal-result', requestId, error: navigator.onLine ? '识别组件下载或运行失败' : '离线识别组件尚未下载完成'}, origin);
      }
    });
  });
  const linkCode = new URLSearchParams(location.hash.slice(1)).get('k');
  const savedCode = localStorage.getItem('life-workbench-key-v1');
  if (linkCode || savedCode) unlock(linkCode || savedCode);
  else readFile().then(html => { if (html) showFile(html, true); else status('请使用完整专属链接打开。'); })
    .catch(() => status('请使用完整专属链接打开。'));
  if (!('serviceWorker' in navigator)) {
    status('当前浏览器不支持离线安装，请用 Safari 打开。');
  } else {
    navigator.serviceWorker.register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(async () => {
        const cached = await caches.match(new URL('./index.html', location.href));
        if ($('app').style.display !== 'block' && !$('status').textContent.startsWith('无法打开')) {
          status(cached ? '已备好离线版' : '正在准备离线版，请保持联网片刻…');
        }
      })
      .catch(() => status('离线缓存未准备好，请联网刷新后重试。'));
  }
})();
