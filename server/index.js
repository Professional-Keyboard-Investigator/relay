import {connectStore} from './store.js';
import {createApp} from './app.js';
const port=Number(process.env.PORT||3000);
const store=await connectStore(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/relay');
const runtime=createApp({store,secret:process.env.JWT_SECRET,origin:process.env.APP_ORIGIN||`http://localhost:${port}`,production:process.env.NODE_ENV==='production'});
runtime.server.listen(port,'127.0.0.1',()=>console.log(`Relay is ready at http://localhost:${port}`));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await runtime.close();await store.close();process.exit(0);});
