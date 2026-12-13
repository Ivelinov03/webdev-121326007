import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
process.env.DATABASE_URL ||= 'postgres://postgres@127.0.0.1:55432/lab_booking_test';
const {default:users}=await import('../data/usersData.js');
const {default:db}=await import('../data/db.js');
const {authenticateUser,verifyPassword}=await import('../services/authService.js');
const original=users.findUserByEmail;
test.after(async()=>{users.findUserByEmail=original;await db.pool.end();});
test('Authentication validates malformed input, missing account, corrupt hashes and database failures',async()=>{
 for(const input of [[null,'x'],['x',null],[5,'x'],['x',5],['x'.repeat(255),'x'],['x','x'.repeat(1025)]])await assert.rejects(authenticateUser(...input),{status:400});
 for(const record of [null,{password_hash:null}]){users.findUserByEmail=async()=>record;await assert.rejects(authenticateUser('x','x'),{status:401});}
 for(const hash of [null,'bad',':abc','salt:','salt:01'])assert.equal(verifyPassword('password',hash),false);
 const hash='salt:'+crypto.scryptSync('correct','salt',64).toString('hex');assert.equal(verifyPassword('correct',hash),true);assert.equal(verifyPassword('wrong',hash),false);
 users.findUserByEmail=async()=>{throw new Error('Database credentials must not leak');};await assert.rejects(authenticateUser('x','x'),{status:500,message:'Internal server error'});
});
