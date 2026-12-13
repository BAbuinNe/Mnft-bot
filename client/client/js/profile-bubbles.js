(() => {
    const layer = document.querySelector('#profile .profile-bubbles');
    const slots = [[12,39],[25,17],[72,17],[88,39],[16,74],[36,82],[64,82],[84,74]];
    function decorate(node, nft) {
        const pattern = nft.patternData?.file_name;
        if (pattern && /^[a-z0-9 _-]+$/i.test(pattern)) {
            node.style.setProperty('--motif', 'url("../m_nft_image/patterns/'+encodeURIComponent(pattern)+'.svg")');
        }
        const color = nft.backgroundData?.back_0;
        if (/^[a-f0-9]{6}$/i.test(color)) node.style.setProperty('--tint','#'+color);
    }
    window.decorateGift = decorate;

    function enableDrag(button) {
        let start, moved;
        button.onpointerdown = e => {
            if (!e.isPrimary || e.button !== 0) return;
            moved = false;
            start = {id:e.pointerId,x:e.clientX,y:e.clientY};
            button.setPointerCapture(e.pointerId);
        };
        button.onpointermove = e => {
            if (!start || e.pointerId !== start.id) return;
            const x = e.clientX-start.x, y = e.clientY-start.y;
            if (!moved && Math.hypot(x,y) < 6) return;
            moved = true;
            button.classList.add('dragging');
            button.style.translate = x+'px '+y+'px';
        };
        button.onpointerup = button.onpointercancel = button.onlostpointercapture = e => {
            if (start?.id !== e.pointerId) return;
            start = null;
            button.classList.remove('dragging');
            button.style.translate = '';
        };
        button.addEventListener('click', e => {
            if (moved && e.detail) e.stopImmediatePropagation();
        }, true);
    }
    function preview(button, nft, guest) {
        const dialog = document.createElement('dialog');
        dialog.className = 'gift-focus';
        dialog.innerHTML = '<button aria-label="Закрыть" class="dismiss">×</button><div class="sphere"></div><h3></h3><button class="details">Открыть карточку</button>';
        const sphere = dialog.querySelector('.sphere');
        decorate(sphere,nft);
        const image = button.querySelector('img')?.cloneNode(true);
        if (image) { image.loading = 'eager'; sphere.append(image); }
        else sphere.textContent = '🎁';
        dialog.querySelector('h3').textContent = nft.fullName || nft.collectionName;
        dialog.querySelector('.dismiss').onclick = () => dialog.close();
        dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
        dialog.querySelector('.details').onclick = () => {
            dialog.close();
            window.viewNFT(Number(nft.id));
        };
        const src = button.querySelector('img')?.dataset.original;
        if (guest) dialog.querySelector('.details').remove();
        if (src && !guest) {
            const url = new URL(src);
            const path = url.pathname.match(/(?:m_nft_image|assets\/gifts)\/[\w%./-]+\.(?:png|webp|gif|jpe?g)$/i);
            if (path && url.origin === location.origin) {
                const copy = document.createElement('button');
                copy.textContent = 'Скопировать код для плагина';
                copy.onclick = async () => {
                    try {
                        await navigator.clipboard.writeText(path[0]);
                        copy.textContent = 'Вставьте код в MNFT Profiles';
                    } catch {
                        window.prompt('Скопируйте код в MNFT Profiles', path[0]);
                    }
                };
                dialog.append(copy);
            }
        }
        dialog.onclose = () => dialog.remove();
        document.body.append(dialog);
        dialog.showModal();
    }
    window.previewPublicGift = (button,nft) => preview(button,nft,true);
    window.renderProfileBubbles = function (nfts, target = layer) {
        const guest = target !== layer;
        if (!target) return;
        target.replaceChildren();
        const gifts = (nfts || []).filter(n => Number.isSafeInteger(+n.id) && +n.id > 0).slice(0, slots.length);
        for (const [i,nft] of gifts.entries()) {
            const button = document.createElement('button');
            button.className = 'profile-bubble';
            button.setAttribute('aria-label', 'Открыть ' + (nft.fullName || 'NFT'));
            button.style.cssText = '--x:'+slots[i][0]+'%;--y:'+slots[i][1]+'%;--delay:'+(-i*0.6)+'s';
            const img = document.createElement('img');
            img.alt = '';
            img.decoding = 'async';
            const model = nft.modelData?.file_name;
            let source = guest ? String(nft.imageUrl || '').replace(/^\//,'') : model ? window.getModelImagePath(nft.collectionName,model) :
                window.getGiftArtwork(nft)?.src || (nft.name ? 'm_nft_image/base/'+encodeURIComponent(nft.name) : nft.image);
            if (source === 'assets/gifts/candy-cow.webp') source = 'assets/gifts/candy-cow.gif';
            img.onerror = () => { if (img.dataset.placeholder) button.textContent = '🎁'; };
            if (typeof source === 'string' && /^\/?(m_nft_image|assets)\//.test(source)) {
                img.dataset.original = new URL(window.giftImage(source), document.baseURI).href;
                img.src = source === 'assets/gifts/candy-cow.gif' ? 'assets/gifts/candy-cow.webp' : window.giftImage(source,true);
                button.append(img);
            } else button.textContent = '🎁';
            decorate(button,nft);
            enableDrag(button);
            button.onclick = () => preview(button,nft,guest);
            target.append(button);
        }
    };
})();
