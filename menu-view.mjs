// Safe presentation shared by the public page, the mini menu and the kitchen preview.
export const htmlText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const usd = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
export const portionPrices = item => item.variants.map(v => [v.label, v.cents === null ? 'Pricing coming soon' : usd(v.cents)].filter(Boolean).join(' · '));
export function picture(item, mode, origin = '') {
  if (item.photo) return origin + (mode === 'preview' ? '/api/big-glat-kitchen/photos/' : '/api/big-glat-menu/photos/') + encodeURIComponent(item.photo);
  return ['ribs','chicken','sausage','packs'].includes(item.art) ? origin+'/big-glat/assets/'+item.art+'.webp' : '';
}
export function menuCards(items,mode,origin='') {
  const featured=mode==='hustle'?items:items.filter(i=>i.featured);
  if (!featured.length) return '<p>The menu is being updated. Please check back soon.</p>';
  return featured.map(item=>{
    const src=picture(item,mode,origin);
    const photo=src?'<img src="'+htmlText(src)+'" alt="'+htmlText(item.name)+'">':'';
    return '<article class="meat">'+photo+'<h3>'+htmlText(item.name)+'</h3><p>'+htmlText(item.description)+'</p><button class="price" type="button" data-product="'+htmlText(item.id)+'" aria-label="View '+htmlText(item.name)+' portions and prices">'+portionPrices(item).map(htmlText).join('<br>')+(item.available?'':'<br>Sold out')+'</button></article>';
  }).join('');
}
