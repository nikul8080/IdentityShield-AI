import { DatabaseSync } from 'node:sqlite';
import { pbkdf2Sync,randomBytes } from 'node:crypto';
import { mkdirSync,readdirSync,readFileSync } from 'node:fs';
import { dirname,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const env={DB:null,DEMO_ADMIN_BOOTSTRAP:''};
export function initializeLocal(){
  const filename=process.env.LOCAL_DB_PATH||resolve(root,'.local-data','identityshield.sqlite');
  mkdirSync(dirname(filename),{recursive:true});const db=new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY);');
  for(const name of readdirSync(resolve(root,'drizzle')).filter(x=>x.endsWith('.sql')).sort()){
    if(db.prepare('SELECT name FROM local_migrations WHERE name=?').get(name))continue;
    db.exec('BEGIN');try{db.exec(readFileSync(resolve(root,'drizzle',name),'utf8'));db.prepare('INSERT INTO local_migrations(name) VALUES(?)').run(name);db.exec('COMMIT')}catch(err){db.exec('ROLLBACK');throw err}
  }
  const make=(sql,params=[])=>({bind:(...a)=>make(sql,a),first:async()=>db.prepare(sql).get(...params)||null,all:async()=>({results:db.prepare(sql).all(...params)}),run:async()=>db.prepare(sql).run(...params)});
  env.DB={prepare:s=>make(s),batch:async stmts=>{db.exec('BEGIN');try{let result=[];for(const stmt of stmts)result.push(await stmt.run());db.exec('COMMIT');return result}catch(err){db.exec('ROLLBACK');throw err}}};
  if(!db.prepare("SELECT user_id FROM accounts WHERE email='admin123@gmail.com'").get()){
    let pw=process.env.LOCAL_ADMIN_PASSWORD||'IS-'+randomBytes(15).toString('base64url');
    if(pw.length<10||pw.length>128)throw Error('LOCAL_ADMIN_PASSWORD must be 10–128 characters');
    const salt=randomBytes(16),hash=pbkdf2Sync(pw,salt,100000,32,'sha256');
    env.DEMO_ADMIN_BOOTSTRAP=salt.toString('hex')+':'+hash.toString('hex');
    console.log('\nLocal demo admin (not the hosted admin):\nEmail: admin123@gmail.com\nPassword: '+pw+'\nSign in once to create the local admin. Then change the password in Account settings.\n');
  }
  return db;
}
