import { MongoClient } from 'mongodb';
export async function connectStore(uri) {
 const client = new MongoClient(uri); await client.connect(); const db=client.db();
 const users=db.collection('users'), messages=db.collection('messages');
 await Promise.all([users.createIndex({email:1},{unique:true}),messages.createIndex({conversation:1,createdAt:-1,_id:-1}),messages.createIndex({sender:1,recipient:1,createdAt:-1}),messages.createIndex({recipient:1,createdAt:-1})]);
 return {close:()=>client.close(), findEmail:email=>users.findOne({email}),findUser:_id=>users.findOne({_id}),addUser:u=>users.insertOne(u),
 listUsers:()=>users.find({},{projection:{password:0,email:0}}).sort({name:1}).limit(200).toArray(),
 addMessage:m=>messages.insertOne(m),
 history:(conversation,before,beforeId)=>messages.find({conversation,...(before?{$or:[{createdAt:{$lt:before}},{createdAt:before,_id:{$lt:beforeId||''}}]}:{})}).sort({createdAt:-1,_id:-1}).limit(50).toArray(),
 latest:uid=>messages.aggregate([{$match:{$or:[{sender:uid},{recipient:uid}]}},{$sort:{createdAt:-1}},{$group:{_id:'$conversation',message:{$first:'$$ROOT'}}}]).toArray()};
}
