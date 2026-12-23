import {timingSafeEqual} from 'node:crypto';
import {need} from './base.mjs';
const encode=new TextEncoder();
const to64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const from64=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export const generate=()=>to64(crypto.getRandomValues(new Uint8Array(32)));
export const digest=async value=>to64(await crypto.subtle.digest('SHA-256',typeof value==='string'?encode.encode(value):value));
export function username(value){
  need(typeof value==='string'&&/^[a-zA-Z][a-zA-Z0-9._-]{2,39}$/.test(value.trim()),400,'用户名须为 3 至 40 位字母、数字、点、下划线或短横线');
  return value.trim().toLowerCase();
}
const COST=600000;
async function derive(password,salt,cost){
  const key=await crypto.subtle.importKey('raw',encode.encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:from64(salt),iterations:cost,hash:'SHA-256'},key,256);
  return new Uint8Array(bits);
}
export async function credentials(value,initial=false){
  need(typeof value==='string'&&value.trim().length>0&&value.length<=256,400,'请填写有效口令');
  if(!initial)need([...value].length>=15,400,'个人密码至少需要 15 个字符');
  const salt=generate();
  return {salt,cost:COST,verifier:to64(await derive(value,salt,COST))};
}
export async function validPassword(value,account){
  need(typeof value==='string'&&value.length>0&&value.length<=256);
  const derived=await derive(value,account?.salt||generate(),account?.cost||COST);
  return timingSafeEqual(derived,from64(account?.verifier||generate()))&&!!account;
}
export async function invitation(){
  const proof=generate();
  return {proof,hashed:await digest(proof),expires:Date.now()+24*3600000};
}
