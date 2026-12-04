import {canonicalLocale} from './locales/locale.mjs';

/** Keep locale in the path while preserving campaign parameters and anchors. */
export function localePageUrl(baseHref,locale,currentHref=baseHref){
 const selected=canonicalLocale(locale)||'ko';
 const destination=new URL(selected==='ko'?'./':`./${selected}/`,baseHref);
 const current=new URL(currentHref);
 destination.search=current.search;
 destination.searchParams.delete('lang');
 destination.hash=current.hash;
 return destination.href;
}

export function localeForPage(href,baseHref){
 const url=new URL(href),base=new URL(baseHref);
 const query=canonicalLocale(url.searchParams.get('lang'));
 const relative=url.pathname.startsWith(base.pathname)?url.pathname.slice(base.pathname.length):'';
 return query||canonicalLocale(relative.split('/')[0])||'ko';
}

export function gameUrlForLocale(locale){return `/loafmew/?lang=${canonicalLocale(locale)||'ko'}`;}

if(globalThis.document){
 const baseHref=new URL('./',import.meta.url).href;
 const selected=localeForPage(location.href,baseHref);
 const documentLocale=canonicalLocale(document.documentElement.lang)||'ko';
 // Historical ?lang= links resolve to the same crawlable pages as the picker.
 if(selected!==documentLocale){
  location.replace(localePageUrl(baseHref,selected,location.href));
 }else{
  document.querySelector('#site-language')?.addEventListener('change',event=>{
   location.assign(localePageUrl(baseHref,event.target.value,location.href));
  });
  document.querySelectorAll('a[href^="/loafmew/?lang="]').forEach(link=>{link.href=gameUrlForLocale(selected);});
 }
}
