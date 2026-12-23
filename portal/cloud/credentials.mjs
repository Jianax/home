import {timingSafeEqual} from 'node:crypto';
import {need} from './base.mjs';
const encode=new TextEncoder();
const to64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const from64=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export const generate=()=>to64(crypto.getRandomValues(new Uint8Array(32)));
export const digest=async value=>to64(await crypto.subtle.digest('SHA-256',typeof value==='string'?encode.encode(value):value));
export function username(value){
  // Continue to recognize already issued opaque handles. New email accounts never fall back to a local part.
  if(typeof value==='string'&&/^[a-zA-Z][a-zA-Z0-9._-]{2,39}$/.test(value.trim()))return value.trim().toLowerCase();
  return emailAddress(value);
}
export function emailAddress(value){
  const bad='请输入有效的邮箱地址';
  need(typeof value==='string'&&!/[\x00-\x1f\x7f]/.test(value),400,bad);
  const text=value.trim(),fields=text.split('@');
  need(text.length<=254&&fields.length===2,400,bad);
  const [local,host]=fields,labels=host.split('.');
  need(local.length>0&&local.length<=64&&/^[A-Za-z0-9._+%'-]+$/.test(local)&&
    !local.startsWith('.')&&!local.endsWith('.')&&!local.includes('..')&&
    labels.length>1&&/^[a-zA-Z]{2,63}$/.test(labels.at(-1))&&
    labels.every(part=>/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(part)),400,bad);
  return text.toLowerCase();
}
const COST=600000;
export const minimumPasswordLength=8;
// No temporary password is created or delivered for mailbox invitations.
export const lockedAccount=()=>({salt:generate(),verifier:generate(),cost:COST});
export async function emailDigest(email,purpose,proof){
  need(['setup','reset'].includes(purpose)&&typeof proof==='string'&&/^[-\w]{43}$/.test(proof));
  return digest('jclaw:mail:v1:'+purpose+':'+emailAddress(email)+':'+proof);
}
export async function emailInvitation(email,purpose){
  const proof=generate();
  return {proof,hashed:await emailDigest(email,purpose,proof),expires:Date.now()+(purpose==='setup'?24:1)*3600000,purpose};
}
async function derive(password,salt,cost){
  const key=await crypto.subtle.importKey('raw',encode.encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:from64(salt),iterations:cost,hash:'SHA-256'},key,256);
  return new Uint8Array(bits);
}
export async function credentials(value,initial=false){
  need(typeof value==='string'&&value.trim().length>0&&value.length<=256,400,'请填写有效口令');
  if(!initial)need([...value].length>=minimumPasswordLength,400,'个人密码至少需要 '+minimumPasswordLength+' 个字符');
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
