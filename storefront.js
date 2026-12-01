import {orderForm, orderStatus} from './preorder.js';
import { htmlText as esc, menuCards, picture, portionPrices } from './menu-view.mjs';

const $=s=>document.querySelector(s);
const modal=$('#action-dialog'),title=$('#dialog-title'),body=$('#dialog-body');
const embedded=$('#store-data').textContent.trim();
const data=embedded ? JSON.parse(embedded) : null;
const mode=data?.mode||'storefront';
const origin=location.hostname==='bigglatbbq.com'||location.hostname==='sitestyles.net'||data ? location.origin : 'https://bigglatbbq.com';
let catalog=data?.catalog;
let pending=null;
async function getMenu(){
  if(catalog)return catalog;
  if(!pending) pending=fetch(origin+'/api/big-glat-menu',{cache:'no-store',credentials:'omit'}).then(async r=>{
    if(!r.ok)throw Error('The current menu could not be loaded.');
    catalog=await r.json();
    document.querySelectorAll('[data-copy]').forEach(el=>{
      if(Object.hasOwn(catalog.copy,el.dataset.copy))el.textContent=catalog.copy[el.dataset.copy];
      if(el.dataset.copy==='email')el.href='mailto:'+catalog.copy.email;
    });
    $('.cards').innerHTML=menuCards(catalog.items,mode,origin);
    return catalog;
  }).catch(e=>{pending=null;throw e});
  return pending;
}
function textNode(tag,text,cls=''){
  const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;
}
function button(label,action){
  const b=textNode('button',label,'btn');b.type='button';b.addEventListener('click',action);return b;
}
function renderMenu(selectedId){
  const items=selectedId?catalog.items.filter(i=>i.id===selectedId):catalog.items;
  if(!items.length)body.append(textNode('p','The kitchen is updating its menu.'));
  const list=document.createElement('div');list.className='dialog-menu';
  for(const item of items) {
    const row=document.createElement('article');row.className='dialog-item';
    const src=picture(item,mode,origin);if(src){const img=document.createElement('img');img.src=src;img.alt='';row.append(img);}
    const info=document.createElement('div');info.className='item-copy';
    info.append(textNode('strong',item.name));if(item.category)info.append(textNode('small',item.category));
    if(item.description)info.append(textNode('p',item.description));
    for(const variant of portionPrices(item))info.append(textNode('small',variant));
    if(!item.available)info.append(textNode('strong','Sold out'));
    row.append(info,button('Ask about item',()=>show('preorder',item.id)));list.append(row);
  }
  body.append(list);
  if(selectedId)body.append(button('Browse full menu',()=>show('menu')));
}
function inquiryForm(kind,selection) {
  const copy=catalog.copy;
  const descriptor=kind==='preorder'?copy.drop:kind==='catering'?copy.catering:'Send Bill a business inquiry.';
  body.append(textNode('p',descriptor,'status-text'));
  body.append(textNode('p',kind==='catering'?'Catering requests are reviewed by the kitchen. A booking requires separate confirmation.':'Ordering is closed. The kitchen can answer your questions.'));
  if(mode==='preview'){
    body.append(textNode('p','Inquiry submission is available on the published website.'));return;
  }
  const form=document.createElement('form');form.className='dialog-form';
  const field=(label,input)=>'<label>'+label+input+'</label>';
  const choices=catalog.items.map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+'</option>').join('');
  form.innerHTML=field('Your name','<input name="name" required maxlength="100" autocomplete="name">')+
    field('Your email','<input name="email" type="email" required maxlength="254" autocomplete="email">')+
    (kind==='preorder'?field('Interested in','<select name="item"><option value="">Choose a meat (optional)</option>'+choices+'</select>')+field('Estimated quantity (optional)','<input name="qty" type="number" min="1" max="100">'):'')+
    (kind==='catering'?field('Event date (optional)','<input name="date" type="date">')+field('Estimated guests (optional)','<input name="guests" type="number" min="1" max="10000">'):'')+
    field('Message','<textarea name="message" rows="3" maxlength="1000"></textarea>')+
    '<button type="submit" class="btn red">Send inquiry</button><output role="status"></output>';
  if(selection&&form.elements.namedItem('item'))form.elements.namedItem('item').value=selection;
  const external=origin!==location.origin||!data?.directInquiries;
  if(external)form.querySelector('button').textContent='Open email draft';
  let id=crypto.randomUUID();
  form.addEventListener('input',()=>{id=crypto.randomUUID();});
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const f=Object.fromEntries(new FormData(form));
    if(external){
      if(f.item)f.item=catalog.items.find(i=>i.id===f.item)?.name||'';
      location.href='mailto:'+copy.email+'?subject='+encodeURIComponent('Big Glat '+kind+' inquiry')+'&body='+encodeURIComponent(Object.entries(f).filter(([,v])=>v).map(([k,v])=>k+': '+v).join('\n'));return;
    }
    const submit=form.querySelector('button'),status=form.querySelector('output');submit.disabled=true;
    const input={...f,id,kind,qty:f.qty?Number(f.qty):null,guests:f.guests?Number(f.guests):null};
    // Keep the same request ID when a lost reply is retried.
    try {
      const r=await fetch('/api/big-glat-inquiries',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',body:JSON.stringify(input)});
      const result=await r.json();if(!r.ok)throw Error(result.error||'Could not send your inquiry.');
      form.replaceChildren(textNode('p','Your inquiry reached Big Glat Kitchen. Reference '+result.reference+'.'));
    }catch(error){status.textContent=error.message||'Could not send. Try again or email the kitchen.';submit.disabled=false;}
  });
  body.append(form);
  const direct=textNode('a',copy.email);direct.href='mailto:'+copy.email;body.append(direct);
  if(kind==='preorder')body.append(document.createElement('br'),button('Browse menu',()=>show('menu')));
}
async function show(kind,selection=''){
  title.textContent=({menu:'Explore the Big Glat menu',preorder:'Weekend Meat Drop',catering:'Catering inquiries',contact:'Contact Big Glat'})[kind];
  body.replaceChildren();
  if(!modal.open)modal.showModal();
  try{await getMenu();if(kind==='menu')renderMenu(selection);
    else if(kind==='preorder' && mode!=='preview' && origin===location.origin){
      const r=await fetch('/api/big-glat-drop',{cache:'no-store'});if(!r.ok)throw Error('Drop unavailable');
      const {drop}=await r.json();if(drop)orderForm(body,catalog,drop,selection);else inquiryForm(kind,selection);
    } else inquiryForm(kind,selection);}
  catch{body.replaceChildren(textNode('p','The current menu could not be loaded.'),button('Try again',()=>show(kind,selection)));}
  modal.scrollTop=0;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-dialog],[data-product]');if(!b)return;
  e.preventDefault();show(b.dataset.dialog||'menu',b.dataset.product||'');
});
modal.querySelector('.close').addEventListener('click',()=>modal.close());
modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
document.querySelectorAll('nav a[href^="#"]').forEach(a=>a.addEventListener('click',()=>{
  document.querySelectorAll('nav a').forEach(n=>n.removeAttribute('aria-current'));a.setAttribute('aria-current','page');
}));
if(!data)getMenu().catch(()=>{});
const chefUrl=origin+'/api/big-glat-chef';
fetch(chefUrl,{method:'HEAD',credentials:'omit'}).then(r=>{
  const type=r.headers.get('Content-Type')||'';if(!r.ok||!/^(image|video)\//.test(type))return;
  const isVideo=type.startsWith('video/'),el=document.createElement(isVideo?'video':'img');el.src=chefUrl;
  if(isVideo){el.controls=true;el.playsInline=true;el.preload='metadata';}else el.alt='Bill, the chef behind Big Glat';
  $('#chef-media').replaceChildren(el);
}).catch(()=>{});

function lookupOrder(){const match=/^#order=([a-f0-9]{64})$/.exec(location.hash);if(!match)return;
  title.textContent='Your preorder';body.replaceChildren();if(!modal.open)modal.showModal();orderStatus(body,match[1]);
}
window.addEventListener('hashchange',lookupOrder);lookupOrder();
