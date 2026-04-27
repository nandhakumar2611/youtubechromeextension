chrome.storage.local.get(['lastInput', 'attachmentCount'], (data) => {
  if (data.lastInput) {
    document.getElementById('preview').textContent = data.lastInput;
  }
  document.getElementById('files').textContent = data.attachmentCount || 0;
});