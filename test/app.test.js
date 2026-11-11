import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {createApp} from '../server/app.js';
// Store double isolates HTTP/session/WebSocket integration from a local Mongo service.
function memoryStore(){const users=[],messages=[];return {users,messages,findEmail:async email=>users.find(u=>u.email===email),findUser:async id=>users.find(u=>u._id===id),addUser:async u=>{if(users.some(x=>x.email===u.email))throw Object.assign(Error('Duplicate'),{code:11000});users.push(u);},listUsers:async()=>users,addMessage:async m=>messages.push(m),history:async(c,b,id)=>messages.filter(m=>m.conversation===c&&(!b||m.createdAt<b||(m.createdAt===b&&m._id<id))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b._id.localeCompare(a._id)).slice(0,50),latest:async uid=>{const grouped=new Map();for(const m of messages)if(m.sender===uid||m.recipient===uid)grouped.set(m.conversation,{_id:m.conversation,message:m});return [...grouped.values()];}};}
test('Registration, sessions, validation, private history, and real-time delivery',async t=>{
 const store=memoryStore(),origin='http://relay.test';const runtime=createApp({store,secret:'test-secret-at-least-32-characters-long',origin});
 runtime.server.listen(0,'127.0.0.1');await once(runtime.server,'listening');t.after(()=>runtime.close());
 const base=`http://127.0.0.1:${runtime.server.address().port}`;
 const request=async(path,{cookie,body,requestOrigin=origin}={})=>{const res=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Origin:requestOrigin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};};
 assert.equal((await request('/users')).status,401);
 assert.equal((await request('/auth/register',{body:{name:'A',email:'bad',password:'short'}})).status,400);
 const register=name=>request('/auth/register',{body:{name,email:name.toLowerCase()+'@example.com',password:'correct horse battery'}});
 const alice=await register('Alice'),bob=await register('Bobby'),eve=await register('Evelyn');
 assert.equal(alice.status,200);assert.equal((await register('Alice')).status,409);
 assert.match(store.users[0].password,/^\$2[aby]\$/);assert.ok(!JSON.stringify(alice.data).includes('password'));
 assert.equal((await request('/auth/login',{body:{email:'alice@example.com',password:'wrong'}})).status,401);
 assert.equal((await request('/auth/login',{body:{email:'alice@example.com',password:'correct horse battery'}})).status,200);
 assert.equal((await request('/messages/'+bob.data.user.id,{cookie:alice.cookie,body:{text:'bad origin'},requestOrigin:'https://other.test'})).status,403);
 assert.equal((await request('/messages/'+bob.data.user.id,{cookie:alice.cookie,body:{text:' '}})).status,400);
 const socket=new WebSocket(base.replace('http','ws')+'/ws',{headers:{Origin:origin,Cookie:bob.cookie}});await once(socket,'open');t.after(()=>socket.terminate());
 const received=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('No real-time message received')),3000);socket.on('message',raw=>{const event=JSON.parse(raw);if(event.type==='message'){clearTimeout(timeout);resolve(event.message);}});});
 const sent=await request('/messages/'+bob.data.user.id,{cookie:alice.cookie,body:{text:'Hello Bobby <script>alert(1)</script>'}});assert.equal(sent.status,201);assert.equal((await received)._id,sent.data.message._id);
 assert.equal((await request('/messages/'+alice.data.user.id,{cookie:bob.cookie})).data.messages.length,1);
 assert.equal((await request('/messages/'+bob.data.user.id,{cookie:eve.cookie})).data.messages.length,0);
 assert.equal((await request('/messages/'+bob.data.user.id+'?before=invalid',{cookie:alice.cookie})).status,400);
 const people=await request('/users',{cookie:alice.cookie});assert.ok(people.data.users.some(u=>u.id===bob.data.user.id));assert.ok(!JSON.stringify(people.data).includes('password'));
 const logout=await request('/auth/logout',{cookie:bob.cookie,body:{}});assert.equal(logout.status,200);assert.equal(logout.cookie,'relay_session=');
});

test('Hosted health checks, proxy IPs, and secure sessions',async t=>{
 const origin='https://relay.example.com';
 const runtime=createApp({store:memoryStore(),secret:'test-secret-at-least-32-characters-long',origin,production:true,trustProxy:1});
 runtime.app.get('/test-client-ip',(req,res)=>res.json({ip:req.ip}));
 runtime.server.listen(0,'127.0.0.1');await once(runtime.server,'listening');t.after(()=>runtime.close());
 const base=`http://127.0.0.1:${runtime.server.address().port}`;
 assert.deepEqual(await (await fetch(base+'/healthz')).json(),{ok:true});
 const ip=await fetch(base+'/test-client-ip',{headers:{'X-Forwarded-For':'198.51.100.8, 203.0.113.9'}});
 assert.equal((await ip.json()).ip,'203.0.113.9');
 const registration=await fetch(base+'/api/auth/register',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Forwarded-For':'203.0.113.9'},body:JSON.stringify({name:'Hosted User',email:'hosted@example.com',password:'correct horse battery'})});
 assert.equal(registration.status,200);
 assert.match(registration.headers.get('set-cookie'),/; Secure/);
 assert.match(registration.headers.get('set-cookie'),/; HttpOnly/);
});
