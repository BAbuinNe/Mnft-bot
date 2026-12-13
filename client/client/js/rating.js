// Состояние рейтинга
let ratingState = {
    currentMode: localStorage.getItem('ratingMode') || 'holders',
    cache: {
        holders: { data: null, timestamp: 0 },
        referrals: { data: null, timestamp: 0 }
    }
};

const CLIENT_CACHE_TTL = 36000; // 30 секунд

function switchRatingMode(mode) {
    if (mode === ratingState.currentMode) return;
    
    ratingState.currentMode = mode;
    localStorage.setItem('ratingMode', mode);
    
    document.querySelectorAll('.rating-mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    
    // Обновляем заголовок
    const heroTitle = document.querySelector('#rating .hero-title');
    if (heroTitle) {
        heroTitle.textContent = mode === 'holders' 
            ? '🏆 Топ коллекционеров' 
            : '👥 Топ рефералов';
    }
    
    loadRatingData();
    if (window.vibrate) window.vibrate([3, 5, 3]);
}

function loadRatingData() {
    const podiumContainer = document.getElementById('ratingPodium');
    const listContainer = document.getElementById('ratingList');
    
    if (!podiumContainer || !listContainer) return;

    const heroTitle = document.querySelector('#rating .hero-title');
    if (heroTitle) {
        heroTitle.textContent = ratingState.currentMode === 'holders' 
            ? '🏆 Топ коллекционеров' 
            : '👥 Топ рефералов';
    }

    // Просто очищаем контейнеры, без сообщения о загрузке
    podiumContainer.innerHTML = '';
    listContainer.innerHTML = '';

    const cache = ratingState.cache[ratingState.currentMode];
    const now = Date.now();
    
    if (cache.data && (now - cache.timestamp) < CLIENT_CACHE_TTL) {
        console.log(`📦 Используем кэшированные данные для ${ratingState.currentMode}`);
        renderRating(cache.data, ratingState.currentMode, true);
    } else {
        console.log(`🔄 Запрашиваем свежие данные для ${ratingState.currentMode}`);
        if (ratingState.currentMode === 'holders') {
            socket.emit('get_top_holders');
        } else {
            socket.emit('get_top_referrers');
        }
    }
}

function renderRating(response, mode = ratingState.currentMode, fromCache = false) {
    console.log('📊 renderRating получил:', response);
    
    const rows = response.data || response;
    if (!Array.isArray(rows)) return;
    const prior = new Map((ratingState.cache[mode]?.data || []).map(user=>[Number(user.id), user]));
    const data = rows.map(row => {
        const last = prior.get(Number(row.id));
        if (last?.identityUntil > Date.now()) {
            row = {...row, username:row.username || last.username, firstName:row.firstName || last.firstName,
                lastName:row.lastName || last.lastName, avatarUrl:row.avatarUrl || last.avatarUrl,
                identityUntil:last.identityUntil};
        }
        const avatar = row.avatarUrl || row.photoUrl || '';
        const valid = /^(https:\/\/|data:image\/jpeg;base64,)/i.test(avatar);
        return {...row, hasAvatar: valid, avatarUrl: valid ? avatar.replace(/"/g, '%22') : ''};
    });
    console.log(`📊 Данные для ${ratingState.currentMode}:`, data);
    
    const podiumContainer = document.getElementById('ratingPodium');
    const listContainer = document.getElementById('ratingList');
    
    if (!podiumContainer || !listContainer) return;

    if (!Array.isArray(data)) return;
    if (!fromCache) ratingState.cache[mode] = {data, timestamp: Date.now()};
    if (mode !== ratingState.currentMode) return;

    if (!data || data.length === 0) {
        podiumContainer.innerHTML = '';
        listContainer.textContent = 'Пока нет участников';
        return;
    }

    // Функция для форматирования имени
    const formatName = (user) => {
        const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[char]));
        if (user.username) return escapeHtml('@' + user.username.replace(/^@/, ''));
        if (user.firstName && user.lastName) {
            return escapeHtml(`${user.firstName} ${user.lastName}`);
        }
        if (user.firstName) {
            return escapeHtml(user.firstName);
        }

        return 'Коллекционер';
    };

    // Функция для создания бейджа надетого NFT
    const getWornNFTBadge = (user) => {
        if (!user.wornNFT) return '';
        
        const nft = user.wornNFT;
        const isPodium = arguments[1]; // костыль для определения контекста
        
        if (nft.imageUrl) {
            return `
                <div class="${isPodium ? 'podium-worn-nft' : 'worn-nft-mini'}" title="Надетый NFT">
                    <img src="${nft.imageUrl}" alt="NFT" 
                         onerror="this.style.display='none'; this.parentElement.innerHTML='🎴'" loading="lazy" decoding="async">
                </div>
            `;
        } else {
            return `
                <div class="${isPodium ? 'podium-worn-nft' : 'worn-nft-mini'}" title="Надетый NFT">
                    <span>🎴</span>
                </div>
            `;
        }
    };

    const getFirstPlaceCrown = () => {
        // Показываем корону только в режиме рефералов
        if (ratingState.currentMode !== 'referrals') return '';
        
        // Ссылка для открытия при клике
        const crownLink = 'https://t.me/nft/XmasStocking-82654';
        
        return `
            <div class="first-place-crown" onclick="event.stopPropagation(); window.open('${crownLink}', '_blank')">
                <img src="m_nft_image/gift.png"
                     alt="Crown" 
                     class="crown-image"
                     onerror="this.style.display='none'; this.parentElement.innerHTML='👑'; this.parentElement.classList.add('crown-fallback');" loading="lazy" decoding="async">
            </div>
        `;
    };

    const top3 = data.slice(0, 3);
    const remaining = data.slice(3, 20);
    
    if (top3.length === 0) {
        podiumContainer.innerHTML = '';
        listContainer.innerHTML = '';
        return;
    }

    let podiumHtml = '';
    
    // Второе место (серебро)
    if (top3[1]) {
        podiumHtml += `
        <div data-player="${Number(top3[1].id)}" class="podium-item second" onclick="window.openPublicProfile?.(${Number(top3[1].id)})">
            <div class="podium-avatar">
                ${top3[1].hasAvatar ? `<img src="${top3[1].avatarUrl}" alt="" onerror="this.style.display='none'; this.parentElement.innerHTML='🥈'" loading="lazy" decoding="async">` : '🥈'}
            </div>
            <div class="podium-name">
                <span class="podium-name-text">${formatName(top3[1])}</span>
                ${top3[1].wornNFT ? `
                    <div class="podium-worn-nft" title="Надетый NFT">
                        ${top3[1].wornNFT.imageUrl 
                            ? `<img src="${top3[1].wornNFT.imageUrl}" alt="" onerror="this.style.display='none'; this.parentElement.innerHTML='🎴'" loading="lazy" decoding="async">`
                            : '🎴'
                        }
                    </div>
                ` : ''}
            </div>
            <div class="podium-count">${top3[1].count} ${ratingState.currentMode === 'holders' ? 'NFT' : 'реф'}</div>
        </div>
        `;
    }
    
    // Первое место (золото)
    if (top3[0]) {
        const hasCrown = ratingState.currentMode === 'referrals'; // true только для рефералов

        podiumHtml += `
        <div data-player="${Number(top3[0].id)}" class="podium-item first ${hasCrown ? 'has-crown' : ''}" onclick="window.openPublicProfile?.(${Number(top3[0].id)})">
            <div class="podium-avatar-container">
                <div class="podium-avatar">
                    ${top3[0].hasAvatar ? `<img src="${top3[0].avatarUrl}" alt="" onerror="this.style.display='none'; this.parentElement.innerHTML='👑'" loading="lazy" decoding="async">` : '👑'}
                </div>
                ${hasCrown ? getFirstPlaceCrown() : ''}
            </div>
            <div class="podium-name">
                <span class="podium-name-text">${formatName(top3[0])}</span>
                ${top3[0].wornNFT ? `
                    <div class="podium-worn-nft" title="Надетый NFT">
                        ${top3[0].wornNFT.imageUrl 
                            ? `<img src="${top3[0].wornNFT.imageUrl}" alt="" onerror="this.style.display='none'; this.parentElement.innerHTML='🎴'" loading="lazy" decoding="async">`
                            : '🎴'
                        }
                    </div>
                ` : ''}
            </div>
            <div class="podium-count">${top3[0].count} ${ratingState.currentMode === 'holders' ? 'NFT' : 'реф'}</div>
        </div>
        `;
    }
    
    // Третье место (бронза)
    if (top3[2]) {
        podiumHtml += `
        <div data-player="${Number(top3[2].id)}" class="podium-item third" onclick="window.openPublicProfile?.(${Number(top3[2].id)})">
            <div class="podium-avatar">
                ${top3[2].hasAvatar ? `<img src="${top3[2].avatarUrl}" alt="" onerror="this.style.display='none'; this.parentElement.innerHTML='🥉'" loading="lazy" decoding="async">` : '🥉'}
            </div>
            <div class="podium-name">
                <span class="podium-name-text">${formatName(top3[2])}</span>
                ${top3[2].wornNFT ? `
                    <div class="podium-worn-nft" title="Надетый NFT">
                        ${top3[2].wornNFT.imageUrl 
                            ? `<img src="${top3[2].wornNFT.imageUrl}" alt="" onerror="this.style.display='none'; this.parentElement.innerHTML='🎴'" loading="lazy" decoding="async">`
                            : '🎴'
                        }
                    </div>
                ` : ''}
            </div>
            <div class="podium-count">${top3[2].count} ${ratingState.currentMode === 'holders' ? 'NFT' : 'реф'}</div>
        </div>
        `;
    }
    
    podiumContainer.innerHTML = podiumHtml;
    
    // Список остальных
    listContainer.innerHTML = remaining.map((user, index) => `
        <div data-player="${Number(user.id)}" class="rating-list-item" onclick="window.openPublicProfile?.(${Number(user.id)})">
            <div class="rating-position">${index + 4}</div>
            <div class="rating-list-avatar">
                ${user.hasAvatar ? `<img src="${user.avatarUrl}" alt="" onerror="this.style.display='none'; this.parentElement.innerHTML='👤'" loading="lazy" decoding="async">` : '👤'}
            </div>
            <div class="rating-list-info">
                <div class="rating-list-name">
                    <span class="rating-list-name-text">${formatName(user)}</span>
                    ${user.wornNFT ? `
                        <div class="worn-nft-mini" title="Надетый NFT">
                            ${user.wornNFT.imageUrl 
                                ? `<img src="${user.wornNFT.imageUrl}" alt="" onerror="this.style.display='none'; this.parentElement.innerHTML='🎴'" loading="lazy" decoding="async">`
                                : '🎴'
                            }
                        </div>
                    ` : ''}
                </div>
                <div class="rating-list-stats">
                    <span>${user.count}</span> ${ratingState.currentMode === 'holders' ? 'NFT' : 'рефералов'}
                </div>
            </div>
        </div>
    `).join('');
    data.slice(0,20).forEach(paintIdentity);
}

function paintIdentity(row) {
    const el = document.querySelector('#rating [data-player="' + Number(row.id) + '"]');
    if (!el) return;
    const label = el.querySelector('.rating-list-name-text,.podium-name-text');
    const avatar = el.querySelector('.rating-list-avatar,.podium-avatar');
    const name = row.username ? '@' + row.username.replace(/^@/,'') :
        [row.firstName,row.lastName].filter(Boolean).join(' ');
    const rank = ratingState.cache[ratingState.currentMode].data.indexOf(row)+1;
    label.textContent = name || 'Коллекционер №' + rank;
    const fallback = () => {
        avatar.textContent = name ? Array.from(name.replace(/^@/,''))[0]?.toUpperCase() || '•' : '№' + rank;
        avatar.style.background = 'hsl(' + (Number(row.id) % 360) + ' 45% 43%)';
        avatar.style.color = 'white';
    };
    if (!/^(https:\/\/|data:image\/jpeg;base64,)/i.test(row.avatarUrl || '')) return fallback();
    const img = avatar.querySelector('img') || new Image();
    img.onerror = fallback;
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    if (img.src !== row.avatarUrl) img.src = row.avatarUrl;
    if (!img.parentNode) avatar.replaceChildren(img);
}

let ratingInitialized = false;
function initRating() {
    console.log('🏆 Инициализация рейтинга');
    
    if (ratingInitialized) {
        loadRatingData();
        return;
    }
    ratingInitialized = true;
    const ratingSection = document.getElementById('rating');
    const heroSection = ratingSection?.querySelector('.hero-section');
    
    if (heroSection && !document.querySelector('.rating-mode-switch')) {
        const switchHtml = `
            <div class="rating-mode-switch">
                <button class="rating-mode-btn ${ratingState.currentMode === 'holders' ? 'active' : ''}" 
                        data-mode="holders" onclick="switchRatingMode('holders')">Холдеры</button>
                <button class="rating-mode-btn ${ratingState.currentMode === 'referrals' ? 'active' : ''}" 
                        data-mode="referrals" onclick="switchRatingMode('referrals')">Рефералы</button>
            </div>
        `;
        heroSection.insertAdjacentHTML('afterend', switchHtml);
    }
    
    window.socket?.on('rating_identity', ({mode,user}) => {
        const rows = ratingState.cache[mode]?.data;
        const row = rows?.find(item => Number(item.id) === Number(user.id));
        if (!row) return;
        Object.assign(row, {identityUntil:Date.now()+300000,username:user.username,firstName:user.firstName,lastName:user.lastName,
            avatarUrl:user.avatarUrl || row.avatarUrl});
        if (ratingState.currentMode === mode) paintIdentity(row);
    });
    // Слушаем фоновые обновления
    if (window.socket) {
        window.socket.on('holders_data_updated', (data) => {
            console.log('🔄 Фоновое обновление холдеров');
            if (ratingState.currentMode === 'holders') {
                renderRating(data);
            }
        });
        
        window.socket.on('referrals_data_updated', (data) => {
            console.log('🔄 Фоновое обновление рефералов');
            if (ratingState.currentMode === 'referrals') {
                renderRating(data);
            }
        });
    }
    
    loadRatingData();
}

// Экспорт функций
window.initRating = initRating;
window.loadRatingData = loadRatingData;
window.switchRatingMode = switchRatingMode;
window.renderRating = renderRating;

