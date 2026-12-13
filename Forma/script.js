'use strict';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = value => new Intl.NumberFormat('ru-RU', {style:'currency', currency:'RUB', maximumFractionDigits:0}).format(value);

// Локальные фотографии имеют приоритет. При отсутствии — внешняя иллюстрация, затем заглушка.
$$('img[data-fallback]').forEach(img => {
  function fallback() {
    if (!img.dataset.tried) { img.dataset.tried = '1'; img.src = img.dataset.fallback; }
    else { img.classList.add('failed'); }
  }
  img.addEventListener('error', fallback);
  if (img.complete && !img.naturalWidth) fallback();
});

// Адаптивное меню.
const nav = $('#nav'), toggle = $('.menu-toggle');
function setMenu(open) {
  nav.classList.toggle('open',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
}
toggle.addEventListener('click',()=>setMenu(toggle.getAttribute('aria-expanded')!=='true'));
$$('a',nav).forEach(link=>link.addEventListener('click',()=>setMenu(false)));
document.addEventListener('click',e=>{if(!e.target.closest('.header'))setMenu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){setMenu(false);toggle.focus();}});
matchMedia('(min-width: 851px)').addEventListener('change',e=>{if(e.matches)setMenu(false);});

// Каталог: исходные цены и категории читаются из HTML.
const products = $$('.product');
const data = new Map(products.map((card,index)=>[card.dataset.id,{card,index,name:$('h3',card).textContent,price:Number(card.dataset.price),category:card.dataset.category}]));
const filters = $$('.filter');
let category = 'all';
function updateCatalog(){
  const max = Number($('#max-price').value), sort = $('#sort').value;
  const entries = [...data.values()];
  entries.sort((a,b)=>sort==='asc'?a.price-b.price:sort==='desc'?b.price-a.price:a.index-b.index);
  let count=0;
  entries.forEach(item=>{
    item.card.hidden = (category!=='all'&&item.category!==category)||item.price>max;
    if(!item.card.hidden)count++;
    $('#products').append(item.card);
  });
  $('#catalog-status').textContent = `Найдено предметов: ${count}`;
  $('#empty').hidden = count!==0;
}
filters.forEach(button=>button.addEventListener('click',()=>{
  category=button.dataset.filter;
  filters.forEach(other=>{const active=other===button;other.classList.toggle('active',active);other.setAttribute('aria-pressed',String(active));});
  updateCatalog();
}));
$('#max-price').addEventListener('change',updateCatalog);
$('#sort').addEventListener('change',updateCatalog);

// Диалоги: нативный dialog поддерживает Escape и удерживает фокус.
const cartDialog=$('#cart'), lightbox=$('#lightbox');
const focusBefore=new WeakMap();
function show(dialog,trigger){focusBefore.set(dialog,trigger);dialog.showModal();document.body.classList.add('dialog-open');}
[cartDialog,lightbox].forEach(dialog=>{
  dialog.addEventListener('close',()=>{if(!document.querySelector('dialog[open]'))document.body.classList.remove('dialog-open');focusBefore.get(dialog)?.focus();});
  dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
});
$$('[data-close]').forEach(button=>button.addEventListener('click',()=>document.getElementById(button.dataset.close).close()));
$$('[data-zoom]').forEach(button=>button.addEventListener('click',()=>{
  const img=$('img',button), large=$('#lightbox-image');
  $('#lightbox-caption').textContent=img.naturalWidth&&!img.classList.contains('failed')?img.alt:'Фотография пока недоступна. Добавьте локальный файл в images.';
  large.hidden=!img.naturalWidth||img.classList.contains('failed');
  if(!large.hidden){large.src=img.currentSrc||img.src;large.alt=img.alt;}else large.removeAttribute('src');
  show(lightbox,button);
}));
lightbox.addEventListener('close',()=>{$('#lightbox-image').removeAttribute('src');$('#lightbox-image').hidden=true;});

// Демонстрационная корзина. Данные находятся только в памяти страницы.
const cart=new Map();
let toastTimer;
function notify(text){const toast=$('#toast');toast.textContent=text;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,2000);}
function total(){return [...cart].reduce((sum,[id,qty])=>sum+data.get(id).price*qty,0);}
function count(){return [...cart.values()].reduce((sum,qty)=>sum+qty,0);}
function renderCart(){
  $('#cart-count').textContent=count();$('#cart-total').textContent=money(total());
  $('#cart-empty').hidden=cart.size!==0;$('#use-cart').disabled=!cart.size;
  const container=$('#cart-items');container.replaceChildren();
  for(const [id,qty] of cart){
    const item=data.get(id), row=document.createElement('div');row.className='cart-line';
    const info=document.createElement('div'), name=document.createElement('strong'), cost=document.createElement('small');
    name.textContent=item.name;cost.textContent=money(item.price*qty);info.append(name,cost);
    const controls=document.createElement('div');controls.className='qty';
    const minus=document.createElement('button'), plus=document.createElement('button'), amount=document.createElement('span');
    minus.type=plus.type='button';minus.textContent='−';plus.textContent='+';amount.textContent=qty;
    minus.setAttribute('aria-label',`Уменьшить количество: ${item.name}`);plus.setAttribute('aria-label',`Увеличить количество: ${item.name}`);plus.disabled=count()>=99;
    minus.addEventListener('click',()=>change(id,-1,'minus'));plus.addEventListener('click',()=>change(id,1,'plus'));
    minus.dataset.control=`${id}-minus`;plus.dataset.control=`${id}-plus`;
    controls.append(minus,amount,plus);row.append(info,controls);container.append(row);
  }
}
function change(id,delta,focusControl){
  if(delta>0&&count()>=99){notify('В демонстрационной подборке максимум 99 предметов.');return;}
  const qty=(cart.get(id)||0)+delta;if(qty<=0)cart.delete(id);else cart.set(id,qty);
  renderCart();if(focusControl){const control=$(`[data-control="${id}-${focusControl}"]`);(control&&!control.disabled?control:$('[data-close="cart"]')).focus();}
}
$$('[data-add]').forEach(button=>button.addEventListener('click',()=>{const before=count();change(button.dataset.add,1);if(count()>before)notify(`${data.get(button.dataset.add).name} — в подборке`);}));
$('.cart-trigger').addEventListener('click',e=>show(cartDialog,e.currentTarget));
$('#use-cart').addEventListener('click',()=>{
  $('#topic').value='Резерв предметов (демо)';$('#quantity').value=count();
  $('#notes').value=[...cart].map(([id,qty])=>`${data.get(id).name} × ${qty}`).join('\n')+`\nИтого: ${money(total())}`;
  focusBefore.set(cartDialog,$('#topic'));cartDialog.close();$('#consult').scrollIntoView({block:'start'});$('#topic').focus({preventScroll:true});
});
renderCart();

// Проверка формы консультации. Нет fetch, оплаты или отправки данных.
const form=$('#consult-form'), date=$('#date'), time=$('#time'), status=$('#form-status');
const localDate=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function updateDate(){
  const now=new Date();date.min=localDate(now);
  [...time.options].forEach(o=>{if(!o.value)return;const [h,m]=o.value.split(':').map(Number);o.disabled=date.value===date.min&&(h*60+m<=now.getHours()*60+now.getMinutes());});
  if(time.selectedOptions[0]?.disabled)time.value='';
}
updateDate();date.addEventListener('change',updateDate);
form.addEventListener('input',e=>{e.target.removeAttribute('aria-invalid');status.hidden=true;});
form.addEventListener('change',e=>{e.target.removeAttribute('aria-invalid');status.hidden=true;});
form.addEventListener('submit',e=>{
  e.preventDefault();updateDate();
  const fields=[$('#topic'),date,time,$('#quantity')];
  fields.forEach(field=>field.removeAttribute('aria-invalid'));
  const invalid=fields.find(field=>!field.checkValidity()||(field===time&&time.selectedOptions[0]?.disabled));
  if(invalid){invalid.setAttribute('aria-invalid','true');status.textContent='Проверьте заполнение выделенного поля. Дата и время не должны быть в прошлом, количество — от 1 до 99.';status.hidden=false;invalid.focus();return;}
  status.textContent='Проверка успешна. Это демонстрация: консультация не назначена, мебель не зарезервирована, данные не отправлены.';status.hidden=false;
});

// Появление секций при прокрутке, с учётом настройки reduced motion.
if('IntersectionObserver'in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observer.unobserve(entry.target);}}),{threshold:.08});
  document.documentElement.classList.add('js-reveal');$$('.reveal').forEach(node=>observer.observe(node));
}
