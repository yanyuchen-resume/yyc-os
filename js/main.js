function openAIPage() {
        const page = document.getElementById('ai-portfolio-page');
        page.scrollTop = 0;
        page.classList.add('active');
        document.body.style.overflow = 'hidden';
        page.querySelectorAll('.ai-fade-in').forEach(el => el.classList.remove('visible'));
    }

    function closeAIPage() {
        if (typeof window.closeAIVideoModal === 'function') {
            window.closeAIVideoModal({ returnFocus: false });
        }
        const page = document.getElementById('ai-portfolio-page');
        page.classList.remove('active');
        document.body.style.overflow = '';
    }

    function openPPTPage() {
        const page = document.getElementById('ppt-portfolio-page');
        page.scrollTop = 0;
        page.classList.add('active');
        document.body.style.overflow = 'hidden';
        document.querySelectorAll('.infinite-canvas-wrapper.dedicated-canvas-wrapper').forEach(el => {
            if(el.__instance) el.__instance.initGrid();
        });

    }

    function closePPTPage() {
        const page = document.getElementById('ppt-portfolio-page');
        page.classList.remove('active');
        document.body.style.overflow = '';

        const sliderWrapper = document.getElementById('dedicated-infinite-wrapper');
        const canvasTitle = document.getElementById('ppt-canvas-title');
        setTimeout(() => {
            if(sliderWrapper) sliderWrapper.classList.remove('active');
            if(canvasTitle) canvasTitle.classList.remove('fade-out');
        }, 500);
    }

    function openMediaPage() {
        const page = document.getElementById('media-portfolio-page');
        page.scrollTop = 0;
        page.classList.add('active');
        document.body.style.overflow = 'hidden';
        page.querySelectorAll('.media-fade-in').forEach(el => el.classList.remove('visible'));

        const rig = document.getElementById('media-projector-rig');
        if (rig) {
            rig.classList.remove('projector-stable');
            rig.classList.add('projector-broken');
            if(window.mediaProjectorTimeout) clearTimeout(window.mediaProjectorTimeout);

            window.mediaProjectorTimeout = setTimeout(() => {
                if (page.classList.contains('active')) {
                    rig.classList.remove('projector-broken');
                    rig.classList.add('projector-stable');
                }
            }, 3000);
        }
    }

    function closeMediaPage() {
        const page = document.getElementById('media-portfolio-page');
        page.classList.remove('active');
        document.body.style.overflow = '';
    }

/* 从作品页回主站：记住点进去时的那张卡，回来落回原位 */
function rememberScroll(el) {
    try {
        const cards = Array.from(document.querySelectorAll('.dp-item'));
        sessionStorage.setItem('yyc:ret', JSON.stringify({
            i: el ? cards.indexOf(el) : -1,
            y: window.scrollY || 0,
            t: Date.now()
        }));
    } catch (e) {}
}

(function restoreScroll() {
    let raw = null;
    try {
        raw = sessionStorage.getItem('yyc:ret');
        if (raw !== null) sessionStorage.removeItem('yyc:ret');
    } catch (e) { return; }
    if (!raw) return;
    let data;
    try { data = JSON.parse(raw); } catch (e) { return; }
    if (!data || Date.now() - (data.t || 0) > 300000) return;

    const go = () => {
        const cards = document.querySelectorAll('.dp-item');
        try {
            if (data.i >= 0 && cards[data.i]) {
                cards[data.i].scrollIntoView({ block: 'center', behavior: 'instant' });
                return;
            }
        } catch (e) {}
        if (data.y > 0) window.scrollTo(0, data.y);
    };
    if (document.readyState === 'complete') { go(); setTimeout(go, 120); }
    else window.addEventListener('load', () => { go(); setTimeout(go, 120); }, { once: true });
})();
