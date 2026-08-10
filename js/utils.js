

function generateClassCode() {
    
    
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < 5; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

function copyClassCode() {
    if (!window.classroom || !window.classroom.classCode) return;
    navigator.clipboard.writeText(window.classroom.classCode).then(() => {
        showToast("Class Code Copied");
    }).catch(() => {
        showToast("Failed to copy code", "error");
    });
}

function showToast(message, type = "success") {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `px-4 py-3 rounded-lg shadow-lg text-sm font-medium text-white transition-all duration-300 opacity-0 translate-y-4 ${type === 'error' ? 'bg-red-500' : 'bg-gray-900 dark:bg-white dark:text-gray-900'}`;
    toast.textContent = message;
    container.appendChild(toast);
    
    void toast.offsetWidth;
    
    toast.classList.remove('opacity-0', 'translate-y-4');
    toast.classList.add('opacity-100', 'translate-y-0');
    
    setTimeout(() => {
        toast.classList.remove('opacity-100', 'translate-y-0');
        toast.classList.add('opacity-0', 'translate-y-4');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function parseMarkdownToHTML(text) {
    if (!text) return "";
    let html = text
        .replace(/^# (.*$)/gim, '<h3 class="text-xl font-bold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-darkBorder pb-3">$1</h3>')
        .replace(/^## (.*$)/gim, '<h4 class="text-sm font-bold text-purple-600 dark:text-purple-400 mb-2 mt-4 uppercase tracking-wider">$1</h4>')
        .replace(/^### (.*$)/gim, '<h5 class="text-sm font-bold text-blue-600 dark:text-blue-400 mb-2 mt-3 uppercase tracking-wider">$1</h5>')
        .replace(/\*\*(.*?)\*\*/gim, '<strong class="font-bold text-gray-900 dark:text-white">$1</strong>')
        .replace(/^\s*-\s+(.*$)/gim, '<li class="ml-4 list-disc">$1</li>')
        .replace(/^\s*\*\s+(.*$)/gim, '<li class="ml-4 list-disc">$1</li>');

    let lines = html.split('\n');
    let inList = false;
    let finalHtml = '';
    
    for (let line of lines) {
        line = line.trim();
        if (!line) {
            if (inList) { finalHtml += '</ul>\n'; inList = false; }
            continue;
        }
        if (line.startsWith('<li')) {
            if (!inList) { finalHtml += '<ul class="mb-4 space-y-1 text-gray-700 dark:text-gray-300 text-sm pl-2">\n'; inList = true; }
            finalHtml += line + '\n';
        } else {
            if (inList) { finalHtml += '</ul>\n'; inList = false; }
            if (line.startsWith('<h')) {
                finalHtml += line + '\n';
            } else {
                finalHtml += `<p class="text-gray-700 dark:text-gray-300 text-sm leading-relaxed mb-3">${line}</p>\n`;
            }
        }
    }
    if (inList) { finalHtml += '</ul>\n'; }
    
    return finalHtml;
}
