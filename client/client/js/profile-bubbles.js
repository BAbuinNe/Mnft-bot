(() => {
    const layer = document.querySelector('#profile .profile-bubbles');
    const slots = [[12,39],[25,17],[72,17],[88,39],[16,74],[36,82],[64,82],[84,74]];
    function decorate(node, nft) {
        if (Number(nft.update) !== 1) return;
        const pattern = nft.patternData?.file_name?.replace(/\.svg$/i,'');
        if (pattern && /^[a-z0-9 _-]+$/i.test(pattern)) {
            node.classList.add('has-motif');
            const url = new URL('m_nft_image/patterns/'+encodeURIComponent(pattern)+'.svg', document.baseURI);
            node.style.setProperty('--motif', 'url("'+url.href+'")');
        }
        const color = nft.backgroundData?.back_0;
        if (/^[a-f0-9]{6}$/i.test(color)) node.style.setProperty('--tint','#'+color);
    }
    window.decorateGift = decorate;

    function enableDrag(button) {
        let start, moved;
        const reduce = matchMedia('(prefers-reduced-motion: reduce)');
        const art = button.querySelector('img');
        function deform(x,y) {
            if (reduce.matches) return;
            const stretch = Math.min(0.19, Math.hypot(x,y)/170);
            const horizontal = Math.abs(x) > Math.abs(y);
            const scale = 1 + stretch;
            button.style.scale = horizontal ? scale+' '+1/scale : 1/scale+' '+scale;
            if (art) art.style.translate = Math.max(-4,Math.min(4,-x/7))+'px '+Math.max(-4,Math.min(4,-y/7))+'px';
        }
        button.onpointerdown = e => {
            if (!e.isPrimary || e.button !== 0) return;
            moved = false;
            if (!reduce.matches) button.style.scale = '1.09 0.88';
            start = {id:e.pointerId,x:e.clientX,y:e.clientY};
            button.setPointerCapture(e.pointerId);
        };
        button.onpointermove = e => {
            if (!start || e.pointerId !== start.id) return;
            const x = e.clientX-start.x, y = e.clientY-start.y;
            if (!moved && Math.hypot(x,y) < 6) return;
            moved = true;
            deform(x,y);
            button.classList.add('dragging');
            button.style.translate = x+'px '+y+'px';
        };
        button.onpointerup = button.onpointercancel = button.onlostpointercapture = e => {
            if (start?.id !== e.pointerId) return;
            start = null;
            button.classList.remove('dragging');
            button.style.translate = '';
            button.style.scale = '';
            if (art) art.style.translate = '';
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
        enableDrag(sphere);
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
