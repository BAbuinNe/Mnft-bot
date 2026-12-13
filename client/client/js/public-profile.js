(function () {
    let activeProfileHandler = null;
    let profileTimeout;
    let startProfileHandled = false;

    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));

    function ensureModal() {
        let modal = document.getElementById('publicProfileModal');
        if (modal) return modal;
        modal = document.createElement('div');
        modal.id = 'publicProfileModal';
        modal.className = 'public-profile-backdrop';
        modal.innerHTML = `
            <section class="public-profile-dialog" role="dialog" aria-modal="true" aria-label="Профиль пользователя">
                <button class="public-profile-close" type="button" aria-label="Закрыть" onclick="window.closePublicProfile()">×</button>
                <div class="public-profile-content"><div class="public-profile-loading">Загрузка профиля…</div></div>
            </section>`;
        modal.addEventListener('click', event => { if (event.target === modal) window.closePublicProfile(); });
        document.body.appendChild(modal);
        const style = document.createElement('style');
        style.textContent = `
            .public-profile-backdrop{position:fixed;inset:0;z-index:10050;background:#0009;display:flex;align-items:center;justify-content:center;padding:18px}
            .public-profile-dialog{position:relative;width:min(560px,100%);max-height:min(82vh,760px);overflow:auto;background:var(--card-bg,#202027);color:var(--text-primary,#fff);border:1px solid #ffffff20;border-radius:22px;padding:24px;box-shadow:0 20px 70px #0008}
            .public-profile-close{position:absolute;right:14px;top:10px;width:40px;height:40px;border:0;border-radius:50%;background:#ffffff18;color:inherit;font-size:28px;cursor:pointer}
            .public-profile-head{text-align:center;padding:12px 0 20px}.public-profile-avatar{width:88px;height:88px;border-radius:50%;object-fit:cover;background:#ffffff20}.public-profile-name{font-size:21px;font-weight:700;margin:12px 0 4px}.public-profile-username{opacity:.7}
            .public-profile-nfts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.public-profile-nft{min-width:0;aspect-ratio:1/1.12;border-radius:14px;background:#ffffff12;overflow:hidden;display:flex;flex-direction:column}.public-profile-nft img{width:100%;height:78%;object-fit:contain}.public-profile-nft span{padding:4px 6px;text-align:center;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.public-profile-loading{text-align:center;padding:40px 8px}
            .rating-list-item,.podium-item{cursor:pointer}.public-profile-link{border:0;background:none;color:var(--accent-color,#54a9ff);font:inherit;text-align:left;cursor:pointer;padding:0}
            @media(max-width:420px){.public-profile-dialog{padding:18px}.public-profile-nfts{grid-template-columns:repeat(2,minmax(0,1fr))}}
        `;
        document.head.appendChild(style);
        return modal;
    }

    function resolveNftImageUrl(value) {
        const raw = String(value || '').trim();
        if (!raw) return '';
        try {
            // GitHub Pages serves this project below /Mnft-bot/, so preserve the
            // repository path when the API sends an absolute-looking /m_nft_image path.
            const path = raw.startsWith('/') ? raw.slice(1) : raw;
            const url = new URL(path, document.baseURI);
            return url.origin === window.location.origin && url.pathname.includes('/m_nft_image/')
                ? url.href
                : '';
        } catch (_error) {
            return '';
        }
    }

    function renderProfile(profile) {
        const content = document.querySelector('#publicProfileModal .public-profile-content');
        const name = [profile.firstName, profile.lastName].filter(Boolean).join(' ') ||
            (profile.username ? `@${profile.username}` : `Пользователь ${profile.id}`);
        const avatar = /^(https:\/\/|data:image\/jpeg;base64,)/i.test(profile.photoUrl || '') ?
            `<img class="public-profile-avatar" src="${escapeHtml(profile.photoUrl)}" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async">` :
            '<div class="public-profile-avatar" style="display:inline-flex;align-items:center;justify-content:center;font-size:38px">👤</div>';
        const cards = (profile.nfts || []).map(nft => {
            const imageUrl = window.giftImage(resolveNftImageUrl(nft.imageUrl), true);
            return `
            <article class="public-profile-nft">
                ${imageUrl ? `<img src="${escapeHtml(imageUrl)}" alt="" loading="lazy" decoding="async">` : '<div style="flex:1;display:grid;place-items:center;font-size:34px">🎁</div>'}
                <span>${escapeHtml(nft.fullName || `${nft.collectionName || 'NFT'} #${nft.number}`)}</span>
            </article>`;
        }).join('');
        content.innerHTML = `
            <header class="public-profile-head"><div class="profile-orbit"><div class="profile-bubbles"></div>${avatar}</div>
                <div class="public-profile-name">${escapeHtml(name)}</div>
                <div class="public-profile-username">${profile.username && (profile.firstName || profile.lastName) ? `@${escapeHtml(profile.username)} · ` : ''}ID ${escapeHtml(profile.id)}</div>
                <div>${Number(profile.nftCount) || 0} NFT</div>
            </header>
            ${cards ? `<div class="public-profile-nfts">${cards}</div>` : '<div class="public-profile-loading">В коллекции пока нет NFT</div>'}`;
        window.renderProfileBubbles(profile.nfts,content.querySelector('.profile-bubbles'));
    }

    window.closePublicProfile = function () {
        const modal = document.getElementById('publicProfileModal');
        if (modal) modal.remove();
        if (activeProfileHandler && window.socket) window.socket.off('public_profile', activeProfileHandler);
        clearTimeout(profileTimeout);
        activeProfileHandler = null;
    };

    window.openPublicProfile = function (userId) {
        const numericId = Number(userId);
        if (!Number.isSafeInteger(numericId) || numericId <= 0 || !window.socket) return;
        const modal = ensureModal();
        modal.style.display = 'flex';
        const content = modal.querySelector('.public-profile-content');
        content.innerHTML = '<div class="public-profile-loading">Загрузка профиля…</div>';
        if (activeProfileHandler) window.socket.off('public_profile', activeProfileHandler);
        clearTimeout(profileTimeout);
        profileTimeout = setTimeout(() => {
            window.socket.off('public_profile', activeProfileHandler);
            content.textContent = 'Сервер не ответил. Откройте профиль ещё раз.';
        }, 8000);
        activeProfileHandler = response => {
            if (Number(response?.profile?.id ?? response?.userId) !== numericId) return;
            clearTimeout(profileTimeout);
            window.socket.off('public_profile', activeProfileHandler);
            if (response.success) renderProfile(response.profile);
            else if (response.error !== 'Profile not found') content.textContent = 'Не удалось загрузить профиль';
            else content.innerHTML = '<div class="public-profile-loading">Профиль не найден. Пользователь ещё не открывал Mini App.</div>';
        };
        window.socket.on('public_profile', activeProfileHandler);
        window.socket.emit('get_public_profile', { userId: numericId });
    };
    // The Android client plugin opens the bot Mini App with this start parameter.
    // Keep this namespace distinct from the numeric referral start parameters.
    window.openPublicProfileFromStartParam = function () {
        if (startProfileHandled) return;
        const startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param || '';
        const match = /^mnftprofile_(\d{1,16})$/.exec(String(startParam));
        if (!match) return;

        const userId = Number(match[1]);
        if (!Number.isSafeInteger(userId) || userId <= 0) return;
        startProfileHandled = true;
        window.openPublicProfile(userId);
    };

})();
