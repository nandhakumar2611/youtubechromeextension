// inject.js
(function() {
    const { fetch: originalFetch } = window;

    window.fetch = async (...args) => {
        const response = await originalFetch(...args);
        const url = args[0];

        // Check if this is the file upload endpoint
        if (typeof url === 'string' && url.includes('/upload-file')) {
            const clone = response.clone();
            clone.json().then(data => {
                // Dispatch a custom event to send the IDs to content.js
                window.dispatchEvent(new CustomEvent('CLAUDE_FILE_UPLOADED', {
                    detail: {
                        org_id: url.split('/organizations/')[1]?.split('/')[0],
                        conv_id: url.split('/conversations/')[1]?.split('/')[0],
                        file_id: data.uuid, // This is the file's UUID
                        file_name: data.file_name || "Attachment"
                    }
                }));
            }).catch(err => console.error("Error reading upload response", err));
        }
        return response;
    };
})();