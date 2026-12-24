import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTikTokLike, normalizeTikTokShare, normalizeTikTokSupport,normalizeTikTokGiftStreak, normalizeTikTokRoomUser, normalizeTikTokMember } from '../bridge/social-normalize.mjs';

test('v2.5 LIKE event becomes viewer-targeted tap delta', () => {
  assert.deepEqual(normalizeTikTokLike({
    common: { msgId: 'like-123' },
    user: { displayId: 'viewer_actual', nickname: 'Nombre visible' },
    count: 7,
    total: 99999
  }), {
    type: 'social', platformKey: 'tiktok', eventType: 'taps',
    username: '@viewer_actual', count: 7, eventId: 'like-123'
  });
});

test('legacy IDs work without treating cumulative total as per-event taps', () => {
  assert.equal(normalizeTikTokLike({ user: { uniqueId: 'old_viewer' }, count: 3, total: 500 }).count, 3);
  assert.equal(normalizeTikTokLike({ user: { displayId: 'viewer' }, total: 500 }), null);
});

test('invalid or missing identities and counts cannot trigger social powers', () => {
  for (const event of [
    null, {}, { count: 20 }, { user: { displayId: 'a' } },
    { user: { displayId: 'a' }, count: 0 },
    { user: { displayId: 'a' }, count: -1 },
    { user: { displayId: 'a' }, count: 0.1 },
    { user: { displayId: 'a' }, count: 'NaN' },
    { user: { displayId: 'a' }, count: 2 ** 60 }
  ]) assert.equal(normalizeTikTokLike(event), null);
});

test('bounds huge batches and strips dangerous control characters', () => {
  const like = normalizeTikTokLike({
    user: { displayId: '@me\u0000ta' },
    count: 500000,
    common: { msgId: '77' }
  });
  assert.equal(like.username, '@meta');
  assert.equal(like.count, 10000);
  assert.equal(like.eventId, '77');
});

test('a verified share uses its account handle and event id without applying a tap',()=>{
  assert.deepEqual(normalizeTikTokShare({user:{displayId:'some_viewer'},common:{msgId:'share-123'}}),{
    type:'social',platformKey:'tiktok',eventType:'share',username:'@some_viewer',eventId:'share-123'
  });
  assert.equal(normalizeTikTokShare({user:{displayId:''}}),null);
  assert.equal(normalizeTikTokShare({user:{displayId:'bad name'}}),null);
});

test('LIVE follows and subscriptions target verified viewer handles',()=>{
 assert.deepEqual(normalizeTikTokSupport('follow',{user:{uniqueId:'abc'},msgId:'f1'}),{
  type:'social',platformKey:'tiktok',eventType:'follow',username:'@abc',eventId:'f1'
 });
 assert.equal(normalizeTikTokSupport('subscribe',{user:{displayId:'bad name'}}),null);
 assert.equal(normalizeTikTokSupport('follow',{uniqueId:'@sub_one'}).username,'@sub_one');
 assert.equal(normalizeTikTokSupport('social',{uniqueId:'viewer'}),null);
});
test('gift streak does not apply a boost until repeatEnd and sends one bounded event',()=>{
 const base={user:{displayId:'gift_viewer'},common:{msgId:'gift-3'},giftType:1,giftName:'Rose',repeatCount:5000};
 assert.equal(normalizeTikTokSupport('gift',{...base,repeatEnd:false}),null);
 assert.deepEqual(normalizeTikTokSupport('gift',{...base,repeatEnd:true}),{
  type:'social',platformKey:'tiktok',eventType:'gift',username:'@gift_viewer',eventId:'gift-3',
  giftName:'Rose',repeatCount:1000,diamonds:0
 });
 assert.equal(normalizeTikTokSupport('gift',{user:{displayId:'a'},giftType:0})?.repeatCount,1);
});
test('connector 2.x gifts carry coin value and hold streak updates until repeatEnd',()=>{
 const base={user:{uniqueId:'rosa_fan'},common:{msgId:'gift-9'},gift:{type:1,name:'Rose',diamondCount:1},repeatCount:30};
 assert.equal(normalizeTikTokSupport('gift',{...base,repeatEnd:0}),null);
 const done=normalizeTikTokSupport('gift',{...base,repeatEnd:1});
 assert.equal(done.giftName,'Rose');assert.equal(done.diamonds,1);assert.equal(done.repeatCount,30);
 const lion=normalizeTikTokSupport('gift',{user:{uniqueId:'big'},gift:{type:2,name:'Lion',diamondCount:29999},repeatCount:1});
 assert.equal(lion.diamonds,29999);
 assert.equal(normalizeTikTokSupport('gift',{user:{uniqueId:'x'},gift:{type:2,name:'Bad',diamondCount:-5}}).diamonds,0);
});
test('an open gift streak is only a counter; the finished one is only a reward',()=>{
 const base={user:{uniqueId:'rosa_fan'},common:{msgId:'g-1'},groupId:'77',gift:{type:1,name:'Rose',diamondCount:1},repeatCount:7};
 assert.deepEqual(normalizeTikTokGiftStreak({...base,repeatEnd:0}),{type:'social',platformKey:'tiktok',eventType:'giftStreak',
  username:'@rosa_fan',giftName:'Rose',repeatCount:7,diamonds:1,streakId:'77'});
 assert.equal(normalizeTikTokSupport('gift',{...base,repeatEnd:0}),null);
 assert.equal(normalizeTikTokGiftStreak({...base,repeatEnd:1}),null);
 assert.equal(normalizeTikTokSupport('gift',{...base,repeatEnd:1}).streakId,'77');
 assert.equal(normalizeTikTokGiftStreak({...base,gift:{type:2,name:'Lion',diamondCount:29999}}),null,'a single gift is not a streak');
 assert.equal(normalizeTikTokGiftStreak({...base,user:{uniqueId:'bad name'}}),null);
 assert.equal(normalizeTikTokGiftStreak(null),null);
});
test('viewer totals and member entries remain informational, never trigger attacks',()=>{
 assert.deepEqual(normalizeTikTokRoomUser({viewerCount:199}),{
  type:'audience',platformKey:'tiktok',eventType:'roomUser',count:199
 });
 assert.equal(normalizeTikTokRoomUser({viewerCount:-1}),null);
 assert.deepEqual(normalizeTikTokMember({user:{displayId:'viewer'}}),{
  type:'audience',platformKey:'tiktok',eventType:'member',username:'@viewer'
 });
});

test('LIVE social events reject unsafe account handles but preserve sanitized valid ones',()=>{
  for(const eventType of ['taps','share','follow','member']){
    const normalize=(event)=>eventType==='taps'?normalizeTikTokLike({...event,count:5})
      :eventType==='share'?normalizeTikTokShare(event)
      :eventType==='member'?normalizeTikTokMember(event)
      :normalizeTikTokSupport('follow',event);
    for(const displayId of ['bad name','<script>','bad/name','@']){
      assert.equal(normalize({user:{displayId}}),null,eventType+' '+displayId);
    }
    assert.equal(normalize({user:{displayId:'@safe\u0000_user'}})?.username,'@safe_user');
    assert.equal(normalize({user:{unique_id:'fallback_id'}})?.username,'@fallback_id');
  }
});
