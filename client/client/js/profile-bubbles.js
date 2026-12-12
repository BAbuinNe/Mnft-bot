(() => {
    const positions = [[13,30],[28,14],[69,15],[87,32],[17,70],[36,82],[64,79],[83,70]];
    const escapeText = value => String(value ?? '').replace(/[&<>"']/g, char =>
        ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    window.renderProfileBubbles = function (nfts) {
        const orbit = document.querySelector('#profile .profile-orbit');
        if (!orbit) return;
        const layer = orbit.querySelector('.profile-bubbles');
        if (!layer) return;
        const visible = (Array.isArray(nfts) ? nfts : []).filter(nft => Number.isSafeInteger(Number(nft.id)) && Number(nft.id) > 0).slice(0, positions.length);
        layer.replaceChildren();
        visible.forEach((nft, index) => {
            const bubble = document.createElement('button');
            bubble.type = 'button';
            bubble.className = 'profile-bubble';
            bubble.style.setProperty('--x', positions[index][0] + '%');
            bubble.style.setProperty('--y', positions[index][1] + '%');
            bubble.style.setProperty('--delay', (-index * 0.6) + 's');
            bubble.setAttribute('aria-label', 'Открыть ' + (nft.fullName || nft.collectionName || 'NFT'));
            bubble.addEventListener('click', () => window.viewNFT?.(Number(nft.id)));
            const art = document.createElement('span');
            art.className = 'profile-bubble-art';
            // The inventory renderer already handles upgraded models and gift artwork.
            if (typeof window.generateNFTImageHTML === 'function') {
                art.innerHTML = window.generateNFTImageHTML(nft);
            } else {
                art.textContent = '🎁';
            }
            bubble.appendChild(art);
            layer.appendChild(bubble);
        });
    };
    document.addEventListener('DOMContentLoaded', () => {
        if (window.cachedUserNFTs) window.renderProfileBubbles(window.cachedUserNFTs);
    });
})();
