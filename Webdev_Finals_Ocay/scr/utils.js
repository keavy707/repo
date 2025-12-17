// scr/utils.js
const utils = (function(){
    function escapeHtml(s){
    return String(s)
        .replaceAll('&','&amp;')
        .replaceAll('<','&lt;')
        .replaceAll('>','&gt;')
        .replaceAll('"','&quot;')
        .replaceAll("'",'&#39;');
    }

    function avatarHTML(name, size=40){
    const initials = (name||'U').split(' ').filter(Boolean).map(x=>x[0].toUpperCase()).slice(0,2).join('');
    const fontSize = Math.max(12, Math.floor(size/2.5));
    return `<div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;border-radius:999px;background:linear-gradient(135deg,#7c9cff,#7ee5a7);color:#05203a;font-weight:700;font-size:${fontSize}px">${escapeHtml(initials)}</div>`;
    }

    function timeAgo(ts){
    const diff = Math.floor((Date.now() - new Date(ts))/1000);
    if (diff < 60) return `${diff}s`;
    if (diff < 3600) return `${Math.floor(diff/60)}m`;
    if (diff < 86400) return `${Math.floor(diff/3600)}h`;
    return `${Math.floor(diff/86400)}d`;
    }

    return { escapeHtml, avatarHTML, timeAgo };
})();
