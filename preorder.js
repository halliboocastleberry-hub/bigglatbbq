import {htmlText as esc,usd} from './menu-view.mjs';

const stateName=v=>({picked_up:'Picked up',received:'Received',accepted:'Accepted',preparing:'Preparing',ready:'Ready',canceled:'Canceled'}[v]||v);
const times=(slot,zone)=>new Intl.DateTimeFormat('en-US',{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(slot.start)+' – '+new Intl.DateTimeFormat('en-US',{timeZone:zone,timeStyle:'short',timeZoneName:undefined}).format(slot.end)+' ('+zone+')';
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
export function orderForm(host,catalog,drop,selected){
  const slots=drop.slots.filter(s=>s.remaining>0);
  const choices=drop.stock.flatMap(s=>{const i=catalog.items.find(i=>i.id===s.item&&i.available);return i&&s.remaining>0?i.variants.filter(v=>v.cents!==null).map(v=>({item:i.id,name:i.name,portion:v.label,cents:v.cents,remaining:s.remaining})):[];});
  if(!slots.length||!choices.length){host.textContent='This drop has sold out. Please check back for another pickup.';return;}
  const form=document.createElement('form');form.className='dialog-form';const receipt=document.createElement('output');receipt.setAttribute('role','status');
  form.innerHTML='<h3>'+esc(drop.title)+'</h3><p>'+esc(drop.instructions)+'</p>'+choices.map((c,index)=>'<label>'+esc(c.name+(c.portion?' · '+c.portion:''))+' · '+usd(c.cents)+'<input aria-label="'+esc(c.name+' '+c.portion+' quantity')+'" type="number" data-line="'+index+'" min="0" max="'+Math.min(100,c.remaining)+'" value="'+(selected===c.item&&choices.findIndex(x=>x.item===selected)===index?1:0)+'"></label>').join('')+
    '<label>Pickup window<select name="slot">'+slots.map(s=>'<option value="'+esc(s.id)+'">'+esc(times(s,drop.zone))+'</option>').join('')+'</select></label>'+
    '<label>Your name<input required name="name" autocomplete="name" maxlength="100"></label><label>Your email<input required type="email" name="email" autocomplete="email" maxlength="254"></label><strong class="order-total"></strong><button type="submit" class="btn red">Review preorder</button>';
  host.append(form,receipt);
  let review=false,id=crypto.randomUUID(),lookup=token(),busy=false;
  function lines(){return [...form.querySelectorAll('[data-line]')].filter(n=>Number(n.value)>0).map(n=>{const c=choices[Number(n.dataset.line)];return {item:c.item,portion:c.portion,cents:c.cents,units:Number(n.value)};});}
  function total(){form.querySelector('.order-total').textContent='Total '+usd(lines().reduce((s,l)=>s+l.cents*l.units,0));}
  form.oninput=()=>{if(busy)return;review=false;id=crypto.randomUUID();lookup=token();form.querySelector('button').textContent='Review preorder';receipt.textContent='';total();};total();
  form.onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    const picks=lines(),s=slots.find(slot=>slot.id===form.elements.slot.value);
    if(!picks.length){receipt.textContent='Choose at least one portion.';return;}
    if(!review){review=true;receipt.textContent='Review your selections and '+times(s,drop.zone)+'. No online payment will be collected.';form.querySelector('button').textContent='Confirm preorder';return;}
    busy=true;form.inert=true;
    try{
      const r=await fetch('/api/big-glat-orders',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,token:lookup,drop:drop.id,slot:s.id,name:form.elements.name.value,email:form.elements.email.value,lines:picks})});
      const d=await r.json();if(!r.ok)throw Error(d.error||'Could not submit. Please try again.');
      form.remove();receipt.textContent='Preorder received. Reference '+d.reference+' · '+usd(d.total)+'. ';
      const a=document.createElement('a');a.textContent='Your private order status link';a.href=location.origin+location.pathname+'#order='+lookup;receipt.append(a);
    }catch(e){receipt.textContent=e.message||'Could not confirm the order. Try again.';}finally{busy=false;form.inert=false;}
  };
}
export async function orderStatus(host,key){
  try{
    const r=await fetch('/api/big-glat-orders/status',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:key})});
    const d=await r.json();if(!r.ok)throw Error(d.error||'Order unavailable.');host.textContent='Order '+d.reference+' · '+stateName(d.state);
  }catch(e){host.textContent=e.message;}
}
