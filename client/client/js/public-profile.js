(function () {
    let activeProfileHandler = null;
    let profileTimeout;
    let startProfileHandled = false;

    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));

    function onBack(e) {
        if (e.key === 'Escape' && !document.querySelector('dialog[open]')) window.closePublicProfile();
    }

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
        modal.tabIndex = -1;
        modal.focus();
        document.addEventListener('keydown', onBack);
        document.getElementById('app').inert = true;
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

    function showGift(card, nft, owner) {
        const dialog = document.createElement('dialog');
        dialog.className = 'visitor-detail';
        dialog.setAttribute('aria-label', nft.fullName || 'Подарок');
        dialog.innerHTML = '<header><button aria-label="Закрыть">×</button></header><h2></h2><dl></dl>';
        const header = dialog.querySelector('header');
        header.style.background = card.style.background;
        window.decorateGift(header, nft);
        const image = card.querySelector('img').cloneNode();
        image.loading = 'eager';
        header.append(image);
        dialog.querySelector('h2').textContent = nft.fullName || nft.collectionName;
        const rows = [['Владелец',owner],['Коллекция',nft.collectionName],['Редкость',nft.rarity]];
        if (Number(nft.update) === 1) {
            rows.push(['Модель',nft.modelName],['Фон',nft.backgroundData?.name],['Узор',nft.patternData?.name]);
        }
        rows.push(['Статус',nft.forSale ? 'На продаже' : 'В коллекции']);
        for (const [label,value] of rows) {
            if (!value) continue;
            const dt = document.createElement('dt'), dd = document.createElement('dd');
            dt.textContent = label;
            dd.textContent = value;
            dialog.querySelector('dl').append(dt,dd);
        }
        dialog.querySelector('button').onclick = () => dialog.close();
        dialog.onclick = event => {
            if (event.target !== dialog) return;
            const r = dialog.getBoundingClientRect();
            if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
        };
        dialog.onclose = () => dialog.remove();
        document.body.append(dialog);
        dialog.showModal();
    }

    function renderProfile(profile) {
        const content = document.querySelector('#publicProfileModal .public-profile-content');
        const name = [profile.firstName, profile.lastName].filter(Boolean).join(' ') ||
            (profile.username ? `@${profile.username}` : `Пользователь ${profile.id}`);
        const avatar = /^(https:\/\/|data:image\/jpeg;base64,)/i.test(profile.photoUrl || '') ?
            `<img class="public-profile-avatar" src="${escapeHtml(profile.photoUrl)}" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async">` :
            '<div class="public-profile-avatar" style="display:inline-flex;align-items:center;justify-content:center;font-size:38px">👤</div>';
        const gifts = (profile.nfts || []).map(n => Number(n.update) === 1 ? n :
            {...n, patternData:null, modelName:null, backgroundData:null});
        const worn = gifts.find(item=>item.dressed);
        content.innerHTML = `
            <header class="public-profile-head profile-header">
                <div class="profile-orbit"><div class="profile-bubbles"></div>${avatar}</div>
                <h2 class="profile-name">${escapeHtml(name)}</h2>
                <div class="public-profile-username">${profile.username && (profile.firstName || profile.lastName) ? '@'+escapeHtml(profile.username)+' · ' : ''}ID ${escapeHtml(profile.id)}</div>
            </header>
            <div class="visitor-count">Инвентарь <span>${Number(profile.nftCount)||0} NFT</span></div>
            <div class="visitor-filters"></div>
            <div class="public-profile-nfts"></div>`;
        const head = content.querySelector('header');
        if (worn) {
            head.style.background = getNFTCardBackground(worn).replace(/^background:\s*|;$/g,'');
            window.decorateGift(head,worn);
        }
        const grid = content.querySelector('.public-profile-nfts');
        const controls = content.querySelector('.visitor-filters');
        const filters = [
            ['Коллекция', n=>n.collectionName],
            ['Модель', n=>n.modelName],
            ['Узор', n=>n.patternData?.name],
            ['Фон', n=>n.backgroundData?.name],
            ['Фильтр', n=>n.forSale ? 'На продаже' : 'Не на продаже']
        ];
        function draw() {
            grid.replaceChildren();
            const shown = gifts.filter(n=>filters.every(([,value,select])=>!select.value || select.value===value(n)));
            if (!shown.length) {
                grid.textContent = gifts.length ? 'Нет подарков по этим фильтрам' : 'Пока нет подарков';
                return;
            }
            const fragment = document.createDocumentFragment();
            for (const nft of shown) {
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'inventory-item visitor-gift';
                card.setAttribute('aria-label',nft.fullName || 'Подарок');
                card.style.background = getNFTCardBackground(nft).replace(/^background:\s*|;$/g,'');
                window.decorateGift(card,nft);
                card.innerHTML = window.nftNumberRibbonMarkup(nft);
                const image = new Image();
                image.alt = '';
                image.loading = 'lazy';
                image.decoding = 'async';
                const src = window.giftImage(resolveNftImageUrl(nft.imageUrl), true);
                image.src = src || 'm_nft_image/gift.png';
                const title = document.createElement('span');
                title.textContent = nft.collectionName || 'NFT';
                card.append(image,title);
                card.onclick = ()=>showGift(card,nft,profile.username ? '@'+profile.username : name);
                fragment.append(card);
            }
            grid.append(fragment);
        }
        for (const filter of filters) {
            const [label,value] = filter;
            const field = document.createElement('label');
            field.textContent = label;
            const select = document.createElement('select');
            select.add(new Option('Все',''));
            for (const option of new Set(gifts.map(value).filter(Boolean))) select.add(new Option(option,option));
            select.onchange = draw;
            filter.push(select);
            field.append(select);
            controls.append(field);
        }
        draw();
        window.renderProfileBubbles(gifts,content.querySelector('.profile-bubbles'));
    }

    window.closePublicProfile = function () {
        const modal = document.getElementById('publicProfileModal');
        if (modal) modal.remove();
        document.removeEventListener('keydown', onBack);
        document.getElementById('app').inert = false;
        if (activeProfileHandler && window.socket) window.socket.off('public_profile', activeProfileHandler);
        clearTimeout(profileTimeout);
        activeProfileHandler = null;
    };

    window.openPublicProfile = function (userId) {
        const numericId = Number(userId);
        if (!Number.isSafeInteger(numericId) || numericId <= 0 || !window.socket) return;
        const modal = ensureModal();
        modal.scrollTop = 0;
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
