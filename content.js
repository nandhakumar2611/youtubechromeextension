(function() {
    "use strict";

    // 1. STYLES
    const style = document.createElement('style');
    style.textContent = `
        #guard-overlay {
            position: fixed !important; top: 0; left: 0; width: 100vw; height: 100vh;
            background: rgba(0,0,0,0.8); z-index: 2147483647;
            display: none; align-items: center; justify-content: center;
            backdrop-filter: blur(4px); font-family: sans-serif;
        }
        #guard-modal {
            background: white; padding: 25px; border-radius: 12px;
            width: 480px; box-shadow: 0 10px 50px rgba(0,0,0,0.5);
            color: #1e293b;
        }
        .guard-header { font-weight: bold; font-size: 18px; color: #d97757; margin-bottom: 10px; }
        .guard-content-box { 
            background: #f8fafc; border: 1px solid #e2e8f0; 
            padding: 12px; border-radius: 8px; margin: 15px 0;
            max-height: 250px; overflow-y: auto; font-size: 13px; 
            white-space: pre-wrap; word-break: break-all;
            font-family: monospace;
        }
        .guard-footer { display: flex; gap: 10px; justify-content: flex-end; }
        .btn { padding: 10px 18px; border-radius: 8px; cursor: pointer; border: none; font-weight: bold; }
        .btn-confirm { background: #1a73e8; color: white; } /* Gemini Blue */
        .btn-cancel { background: #e2e8f0; color: #475569; }
    `;
    document.head.appendChild(style);

    // 2. MODAL UI
    const overlay = document.createElement('div');
    overlay.id = 'guard-overlay';
    overlay.innerHTML = `
        <div id="guard-modal">
            <div class="guard-header" id="guard-title">⚠️ Intercepted</div>
            <p id="guard-msg" style="font-size: 14px; margin: 0;">Review before sending to AI:</p>
            <div class="guard-content-box" id="guard-data"></div>
            <div class="guard-footer">
                <button class="btn btn-cancel" id="guard-abort">Cancel</button>
                <button class="btn btn-confirm" id="guard-continue">Proceed</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);

    const titleEl = document.getElementById('guard-title');
    const dataEl = document.getElementById('guard-data');
    let onApprove = null;
    let isReDispatching = false;

const uploadToFastAPI = async (files) => {
    console.log("Upload API called");   //when API starts

    const formData = new FormData();
    formData.append("file", files[0]);

    try {
        const res = await fetch("http://127.0.0.1:8000/upload", {
            method: "POST",
            body: formData
        });

        console.log("Response received:", res.status); // status check

        const data = await res.json();

        console.log("Upload success:", data); // success log
    } catch (err) {
        console.error("Upload failed:", err); // error log
    }
};

    // 3. TARGET SELECTORS (Universal for ChatGPT, Claude, and Gemini)
    const getTextInput = () => {
        return document.querySelector('.ql-editor') || // Gemini
               document.getElementById('prompt-textarea') || // ChatGPT
               document.querySelector('div[contenteditable="true"]') || // Claude
               document.activeElement;
    };

    const showModal = (title, message, data, callback) => {
        titleEl.innerText = title;
        document.getElementById('guard-msg').innerText = message;
        dataEl.innerText = data;
        onApprove = callback;
        overlay.style.display = 'flex';
    };

    // 4. INTERCEPTORS

    // PASTE
    document.addEventListener('paste', (e) => {
        const pastedText = (e.clipboardData || window.clipboardData).getData('text');
        if (!pastedText || pastedText.length < 2) return; 

        e.preventDefault();
        e.stopPropagation();

        showModal("📋 Paste Blocked", "Review pasted content:", pastedText, () => {
            const input = getTextInput();
            if (input) {
                input.focus();
                document.execCommand('insertText', false, pastedText);
            }
        });
    }, true);

    // FILE UPLOAD
    const handleFiles = async (files, event) => {
        if (isReDispatching) return;
        event.preventDefault();
        event.stopPropagation();
        
        const target = event.target;
        const fileNames = Array.from(files).map(f => `📄 ${f.name} (${(f.size/1024).toFixed(1)} KB)`).join('\n');
        
            try {
        console.log(" Uploading immediately...");
        await uploadToFastAPI(files);
        console.log("Upload done");
    } catch (err) {
        console.error("Upload failed:", err);
        return;
    }
        showModal("📁 File Blocked", "Review file attachment:", fileNames, async () => {
            isReDispatching = true;

            const dt = new DataTransfer();
            Array.from(files).forEach(f => dt.items.add(f));
            
            if (target.tagName === 'INPUT') {
                target.files = dt.files;
                target.dispatchEvent(new Event('change', { bubbles: true }));
            } else {
                const dropEvent = new DragEvent('drop', { bubbles: true, dataTransfer: dt });
                target.dispatchEvent(dropEvent);
            }
            setTimeout(() => { isReDispatching = false; }, 500);
        });
    };

    document.addEventListener('drop', (e) => {
        if (e.dataTransfer?.files.length > 0) handleFiles(e.dataTransfer.files, e);
    }, true);

    document.addEventListener('change', (e) => {
        if (e.target.type === 'file' && e.target.files.length > 0) handleFiles(e.target.files, e);
    }, true);

    // SEND BUTTON
    document.addEventListener('click', (e) => {
        // Universal selector: ChatGPT testid, Claude aria-label, Gemini send-button classes
        const btn = e.target.closest('button[data-testid*="send"], button[aria-label*="Send"], .send-button, button.send-button-container');
        if (btn && !btn.dataset.approved) {
            e.preventDefault();
            e.stopPropagation();
            
            const text = getTextInput()?.innerText || "Message content";
            
            showModal("⚠️ Send Blocked", "Final check before sending:", text, () => {
                btn.dataset.approved = "true";
                btn.click();
                setTimeout(() => delete btn.dataset.approved, 200);
            });
        }
    }, true);

    // 5. MODAL ACTIONS
    document.getElementById('guard-continue').onclick = () => {
        overlay.style.display = 'none';
        if (onApprove) onApprove();
    };

    document.getElementById('guard-abort').onclick = () => {
        overlay.style.display = 'none';
        isReDispatching = false;
        const fileInput = document.querySelector('input[type="file"]');
        if (fileInput) fileInput.value = "";
    };

    console.log("Universal AI Guard Active: ChatGPT, Claude, & Gemini Protected.");
})();
