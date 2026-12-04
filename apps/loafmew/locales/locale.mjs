export const LOCALE_NAMES={ko:'한국어',en:'English',ja:'日本語','zh-Hans':'简体中文','zh-Hant':'繁體中文',es:'Español','pt-BR':'Português (Brasil)',fr:'Français',de:'Deutsch',id:'Bahasa Indonesia',vi:'Tiếng Việt',th:'ไทย'};
export const SUPPORTED_LOCALES=Object.freeze(Object.keys(LOCALE_NAMES));
export function canonicalLocale(value){
 if(typeof value!=='string')return null;
 const tag=value.trim().replaceAll('_','-').toLowerCase(),parts=tag.split('-'),base=parts[0];
 if(base==='zh'){if(parts.includes('hant'))return 'zh-Hant';if(parts.includes('hans'))return 'zh-Hans';return parts.some(x=>['tw','hk','mo'].includes(x))?'zh-Hant':'zh-Hans';}
 if(base==='pt')return 'pt-BR';
 return SUPPORTED_LOCALES.includes(base)?base:null;
}
export function resolveLocale(value){for(const item of Array.isArray(value)?value:[value]){const locale=canonicalLocale(item);if(locale)return locale;}return 'en';}
export function preferredLocale({query,saved,languages=globalThis.navigator?.languages||[globalThis.navigator?.language]}={}){return canonicalLocale(query)||canonicalLocale(saved)||resolveLocale(languages);}
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const format=(s,args)=>s.replace(/\{(v\d+)\}/g,(token,key)=>Object.hasOwn(args,key)?String(args[key]):token);
export function createTranslator(messages={}){
 const patterns=Object.entries(messages).filter(([key])=>/\{v\d+\}/.test(key)).sort(([a],[b])=>b.replace(/\{v\d+\}/g,'').length-a.replace(/\{v\d+\}/g,'').length).map(([key,value])=>{const slots=[];let cursor=0,pattern='';for(const m of key.matchAll(/\{(v\d+)\}/g)){pattern+=escape(key.slice(cursor,m.index))+'(.+?)';slots.push(m[1]);cursor=m.index+m[0].length;}pattern+=escape(key.slice(cursor));return {regex:new RegExp(`^${pattern}$`,'u'),slots,value};});
 function translate(source,args={}){
  const text=String(source);if(Object.hasOwn(messages,text))return format(messages[text],args);
  const matchSpace=text.match(/^(\s*)(.*?)(\s*)$/su),body=matchSpace[2];
  if(Object.hasOwn(messages,body))return matchSpace[1]+format(messages[body],args)+matchSpace[3];
  for(const p of patterns){const found=body.match(p.regex);if(found){const values={...args};p.slots.forEach((slot,i)=>values[slot]=found[i+1]);return matchSpace[1]+format(p.value,values)+matchSpace[3];}}
  return format(text,args);
 }
 return translate;
}
export function localeChoiceUrl(href,locale){const url=new URL(href);if(url.searchParams.has('lang'))url.searchParams.set('lang',resolveLocale(locale));return url.href;}
