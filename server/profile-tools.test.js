import test from 'node:test';
import assert from 'node:assert/strict';
import {deliverPlugin, enrich} from './profile-tools.js';
import {createHash} from 'node:crypto';

test('only signed recipient, exact beta, no duplicate, handles blocked bot',async t=>{
    const socket={data:{telegramUserId:42},chat_id:100};
    const redis={set:async()=> 'OK'};
    const call=t.mock.method(globalThis,'fetch',async (url,{body})=>{
        assert.equal(body.get('chat_id'),'42');
        const file=body.get('document');
        assert.equal(file.name,'mnft_profile.plugin');
        assert.equal(createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex'),
            'd653f4b0680a647cac3e42c3b5dcf71a1623dc7a0485c8744937b3d0a0434d42');
        return Response.json({ok:true,result:{document:{}}});
    });
    assert.equal(await deliverPlugin(socket,redis,'test'),'sent');
    assert.equal(await deliverPlugin(socket,{set:async()=>null},'test'),'wait');
    assert.equal(await deliverPlugin({data:{}},redis,'test'),'unauthorized');
    assert.equal(call.mock.callCount(),1);
    call.mock.mockImplementation(async()=>Response.json({error_code:403},{status:403}));
    assert.equal(await deliverPlugin(socket,redis,'test'),'start');
});
test('recover legacy name and small avatar, cache results, never send token to client',async t=>{
    const call=t.mock.method(globalThis,'fetch',async url=>{
        if(url.endsWith('/getChat'))return Response.json({ok:true,result:{id:777,type:'private',username:'demo',photo:{small_file_id:'x'}}});
        if(url.endsWith('/getFile'))return Response.json({ok:true,result:{file_path:'photos/demo.jpg'}});
        return new Response(new Uint8Array([255,216,255,217]));
    });
    const db={run:async()=>{}};
    const rows=await Promise.all([1,2].map(()=>enrich(db,'test-token',{id:777})));
    assert.equal(rows[0].username,'demo');
    assert.match(rows[1].avatarUrl,/^data:image\/jpeg;base64,/);
    assert.ok(!JSON.stringify(rows).includes('test-token'));
    assert.equal(call.mock.callCount(),3);
});

test('legacy thumbnail survives missing chat photo and unavailable name storage',async t=>{
    t.mock.method(globalThis,'fetch',async (url,options)=>{
        if(url.endsWith('/getChat'))return Response.json({ok:true,result:{id:778,type:'private',username:'old'}});
        if(url.endsWith('/getUserProfilePhotos')) return Response.json({ok:true,result:{photos:[[
            {width:640,height:640,file_id:'large'},{width:80,height:80,file_id:'small'}
        ]]}});
        if(url.endsWith('/getFile')){
            assert.equal(JSON.parse(options.body).file_id,'small');
            return Response.json({ok:true,result:{file_path:'photos/thumbnail.jpg'}});
        }
        return new Response(new Uint8Array([255,216,255,217]));
    });
    const row=await enrich({run:async()=>{throw Error('offline')}},'test-token',{id:778});
    assert.equal(row.username,'old');
    assert.match(row.avatarUrl,/^data:image\/jpeg;base64,/);
});
