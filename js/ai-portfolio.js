document.addEventListener('DOMContentLoaded', () => {
const matrixCanvas = document.getElementById('matrix-canvas');
        if (matrixCanvas) {
            const mCtx = matrixCanvas.getContext('2d');
            let mWidth, mHeight;
            let mColumns, mDrops = [];
            const mChars = '01'.split('');
            const mFontSize = 18;

            function initMatrix() {
                mWidth = matrixCanvas.width = window.innerWidth;
                mHeight = matrixCanvas.height = window.innerHeight;
                mColumns = Math.floor(mWidth / mFontSize);
                mDrops = [];
                for (let x = 0; x < mColumns; x++) {
                    mDrops[x] = Math.random() * -100;
                }
            }
            initMatrix();
            window.addEventListener('resize', initMatrix);

            function drawMatrix() {
                mCtx.fillStyle = 'rgba(5, 5, 5, 0.05)';
                mCtx.fillRect(0, 0, mWidth, mHeight);
                mCtx.fillStyle = '#39ff14';
                mCtx.font = 'bold ' + mFontSize + 'px monospace';

                for (let i = 0; i < mDrops.length; i++) {
                    const text = mChars[Math.floor(Math.random() * mChars.length)];
                    mCtx.globalAlpha = Math.random() * 0.5 + 0.5;
                    mCtx.fillText(text, i * mFontSize, mDrops[i] * mFontSize);

                    if (mDrops[i] * mFontSize > mHeight && Math.random() > 0.975) {
                        mDrops[i] = 0;
                    }
                    mDrops[i] += 0.8;
                }
                mCtx.globalAlpha = 1;
                requestAnimationFrame(drawMatrix);
            }
            drawMatrix();
        }


const aiOverlay = document.getElementById('ai-portfolio-page');
        const aiObserver = new IntersectionObserver((entries) => { entries.forEach(entry => { if(entry.isIntersecting) entry.target.classList.add('visible'); }); }, { root: aiOverlay, threshold: 0.15 });
        document.querySelectorAll('.ai-fade-in').forEach(el => aiObserver.observe(el));


});
