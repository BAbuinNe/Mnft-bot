import { telegramMethod } from './payments.js';
import { pluginBytes } from './plugin-data.js';

export async function deliverPlugin(socket, redis, token) {
    const id = socket.data.telegramUserId;
    if (!Number.isSafeInteger(id) || id < 1) return 'unauthorized';
    try {
        if (!await redis.set('mnft:plugin:' + id, '1', {NX:true, EX:15})) return 'wait';
        const body = new FormData();
        body.set('chat_id', String(id));
        body.set('document', new Blob([pluginBytes], {type:'application/octet-stream'}), 'mnft_profile.plugin');
        body.set('caption', 'MNFT Profiles 0.3.0 · Android · бета\nОткройте файл в ExteraGram с включёнными плагинами. В Mini App нажмите на пузырь своего подарка, скопируйте код и вставьте его в настройки MNFT Profiles. Оформление видно только на вашем устройстве.');
        const response = await fetch('https://api.telegram.org/bot'+token+'/sendDocument', {
            method:'POST', body, signal:AbortSignal.timeout(12000)
        });
        const result = await response.json();
        if (result.error_code === 403 || result.error_code === 400) return 'start';
        return response.ok && result.ok && result.result?.document ? 'sent' : 'error';
    } catch { return 'error'; }
}

const cache = new Map();
const pending = new Map();
async function smallPhoto(token, fileId) {
    if (!fileId) return '';
    const file = await telegramMethod(token, 'getFile', {file_id:fileId});
    if (!file.file_path || file.file_size > 49152) return '';
    const response = await fetch('https://api.telegram.org/file/bot'+token+'/'+file.file_path,
        {signal:AbortSignal.timeout(4000)});
    if (!response.ok) return '';
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 49152 || bytes[0] !== 255 || bytes[1] !== 216) return '';
    return 'data:image/jpeg;base64,' + bytes.toString('base64');
}

async function lookup(db, token, id) {
    const extra = {};
    let fileId;
    try {
        const chat = await telegramMethod(token, 'getChat', {chat_id:id});
        if (chat.type !== 'private' || Number(chat.id) !== id) return {};
        extra.username = chat.username || '';
        extra.firstName = chat.first_name || '';
        extra.lastName = chat.last_name || '';
        fileId = chat.photo?.small_file_id;
    } catch { /* The photo endpoint can still return a public thumbnail. */ }

    const save = async () => {
        if (!extra.username && !extra.firstName) return;
        await db.run(`UPDATE users SET
            username=COALESCE(NULLIF(username,''),?),
            first_name=COALESCE(NULLIF(first_name,''),?),
            last_name=COALESCE(NULLIF(last_name,''),?)
            WHERE id=? AND (COALESCE(username,'')='' OR COALESCE(first_name,'')='')`,
            [extra.username,extra.firstName,extra.lastName,id]);
    };
    const loadPhoto = async () => {
        let photo = fileId ? await smallPhoto(token,fileId).catch(()=> '') : '';
        if (!photo) {
            const pictures = await telegramMethod(token,'getUserProfilePhotos',{user_id:id,limit:1});
            const sizes = pictures.photos?.[0] || [];
            const smallest = sizes.filter(s=>s.file_id && !(s.file_size > 49152))
                .sort((a,b)=>a.width*a.height-b.width*b.height)[0];
            if (smallest && smallest.file_id !== fileId) photo = await smallPhoto(token,smallest.file_id);
        }
        if (photo) extra.avatarUrl = photo;
    };
    await Promise.allSettled([save(),loadPhoto()]);
    const ttl = extra.avatarUrl ? 1800000 : 300000;
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    cache.set(id,{extra,expires:Date.now()+ttl});
    return extra;
}

export async function enrich(db, token, row) {
    const id = Number(row.id);
    if (!Number.isSafeInteger(id) || id <= 0 || (row.username && row.avatarUrl)) return row;
    let entry = cache.get(id);
    if (!entry || entry.expires <= Date.now()) {
        if (!pending.has(id)) pending.set(id,lookup(db, token, id).finally(()=>pending.delete(id)));
        entry = {extra:await pending.get(id)};
    }
    const {username,firstName,lastName,avatarUrl} = entry.extra;
    return {...row,username:row.username || username || '',firstName:row.firstName || firstName || '',
        lastName:row.lastName || lastName || '',avatarUrl:row.avatarUrl || avatarUrl || ''};
}
