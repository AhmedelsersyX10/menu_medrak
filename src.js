import {createClient} from '@supabase/supabase-js';
import QRCode from 'qrcode';
import './style.css';

const app=document.querySelector('#app');
const admin=location.pathname.startsWith('/admin');
const passwordRecovery=admin&&new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';
const sb=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_KEY);
const demo=location.pathname==='/';
const branch=new URLSearchParams(location.search).get('branch')||'main';
const categories=[
 ['hot','المشروبات الساخنة','Hot drinks',1],['cold','المشروبات الباردة','Iced drinks',2],
 ['filter-hot','قهوة مقطّرة حارة','Hot filter coffee',3],['filter-cold','قهوة مقطّرة باردة','Iced filter coffee',3],
 ['cheesecake','تشيز كيك','Cheesecake',4],['cakes','الكيك','Cakes',4],
 ['croissant','كرواسون','Croissants',4],['cookies-loaf','الكوكيز والكيك الإنجليزي','Cookies & loaf cakes',4]];
const tabs=[['الكل','All'],['ساخن','Hot'],['بارد','Iced'],['قهوة مقطّرة','Filter coffee'],['الحلا والمخبوزات','Bakery']];
const escape=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=(v)=>typeof v==='string'&&(/^\/images\/[\w.-]+$/.test(v)||v.startsWith('https://'))?escape(v):'/images/logo.png';
let en=!admin&&localStorage.getItem('medrak-lang')==='en', tab=0, items=[], query='';
const t=(a,b)=>en?b:a;
const money=(v)=>new Intl.NumberFormat(en?'en-SA':'ar-SA',{maximumFractionDigits:2}).format(v)+' '+t('ر.س','SAR');
const image=(i)=>'<img width="200" height="200" src="'+url(i.image)+'" alt="" loading="lazy">';
function menuShell(){
 document.documentElement.lang=t('ar','en');document.documentElement.dir=t('rtl','ltr');
 app.innerHTML='<header class="wrap mast"><a href="'+(demo?'/':'/menu/')+'" aria-label="Medrak"><img src="/images/logo.png" alt="مدراك"></a><div><button id="lang">'+t('English','العربية')+'</button></div></header><main class="wrap"><div class="hero"><div><h1>'+t('قائمة مدراك','Medrak menu')+'</h1><p>'+t('حيث تدرك معنى القهوة','Discover the meaning of coffee')+'</p></div></div><div class="loyaltyCallout"><p>'+t('اجمع الأختام وخد مشروب مختار هدية','Collect stamps and get a selected drink on us')+'</p><a href="https://nuqtaty.com/w/mdrak-medrak">'+t('انضم لولاء مدراك','Join Medrak Rewards')+'</a></div><nav id="tabs" aria-label="'+t('أقسام المنيو','Menu categories')+'"></nav><label class="search"><span>'+t('بحث','Search')+'</span><input type="search" id="query" placeholder="'+t('ابحث باسم الصنف','Find a menu item')+'"></label>'+(demo?'<p class="previewNote">'+t('معاينة مدراك · أسعار الحلا والسعرات مؤقتة','Medrak preview · Dessert prices and calories are provisional')+' · <a href="/admin/">'+t('لوحة الإدارة','Dashboard')+'</a></p>':'')+'<div id="results" aria-live="polite"></div></main><footer class="wrap">'+t('مدراك','Medrak')+'</footer>';
 document.querySelector('#lang').onclick=()=>{en=!en;localStorage.setItem('medrak-lang',t('ar','en'));menuShell();renderMenu()};
 const search=document.querySelector('#query');search.value=query;search.oninput=()=>{query=search.value;renderMenu()};
}
function renderMenu(){
 const nav=document.querySelector('#tabs');
 nav.innerHTML=tabs.map(([a,b],i)=>'<button data-index="'+i+'" aria-pressed="'+(i===tab)+'">'+t(a,b)+'</button>').join('');
 nav.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{tab=Number(btn.dataset.index);renderMenu();nav.querySelector('[aria-pressed=true]').focus({preventScroll:true})});
 const wanted=normalize(query);
 const matches=items.filter(x=>normalize(x.ar+' '+x.en).includes(wanted));
 document.querySelector('#results').innerHTML=categories.map(([id,a,b,group])=>{
 const entries=matches.filter(x=>x.category===id);
 if((tab&&tab!==group)||!entries.length)return '';
 return '<section class="group"><h2>'+t(a,b)+'</h2><div class="grid">'+entries.map(i=>'<article>'+image(i)+'<div class="itemTitle"><h3>'+escape(t(i.ar,i.en))+'</h3><strong>'+money(i.price)+'</strong></div><p>'+i.kcal+' '+t('سعرة حرارية','kcal')+(!i.available?' · '+t('نفد اليوم','Sold out'):'')+'</p></article>').join('')+'</div></section>';
 }).join('')||'<p role="status">'+t('لا توجد أصناف مطابقة.','No matching items.')+'</p>';
}
function normalize(s){return s.trim().toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'')}
async function publicMenu(){
 menuShell();const result=document.querySelector('#results');result.textContent=t('جارٍ تحميل المنيو…','Loading the menu…');
 if(demo){const r=await fetch('/menu-data.json');if(!r.ok)throw Error('Preview unavailable');items=await r.json();renderMenu();return}
 const {data,error}=await sb.rpc('read_branch_menu',{requested_branch:branch});
 if(error){document.querySelector('#results').textContent=t('تعذّر تحميل المنيو. حدّث الصفحة للمحاولة.','Unable to load the menu. Refresh to retry.');return}
 if(!data.length){document.querySelector('#results').textContent=t('المنيو لسه ما اتنشرش.','The menu has not been published yet.');return}
 items=data;renderMenu();
}
async function adminPage(){
 const {data:{session}}=await sb.auth.getSession();
 app.innerHTML='<main class="wrap admin"><header class="mast"><a href="/menu/">منيو مدراك</a><h1>إدارة المنيو</h1></header><p id="message" role="status"></p><div id="tools"></div><div id="dashboard"></div></main>';
 const message=document.querySelector('#message'), dashboard=document.querySelector('#dashboard'),tools=document.querySelector('#tools');
 if(!session){
  dashboard.innerHTML=`<form class="login">
   <label>البريد الإلكتروني<input type="email" name="email" autocomplete="username" required></label>
   <label>كلمة المرور<input type="password" name="password" autocomplete="current-password" required></label>
   <button type="submit">دخول</button>
   <button type="button" id="resetPassword">تعيين أو استعادة كلمة المرور</button>
  </form>`;
  const form=dashboard.querySelector('form');
  const submit=form.querySelector('[type="submit"]');
  const reset=form.querySelector('#resetPassword');
  if(passwordRecovery||new URLSearchParams(location.hash.slice(1)).has('error_code')){
   message.textContent='رابط الاستعادة غير صالح أو انتهت مدته. اطلب رابط جديد.';
  }
  form.onsubmit=async event=>{
   event.preventDefault();
   const {email,password}=form.elements;
   submit.disabled=reset.disabled=true;
   try{
    const {error}=await sb.auth.signInWithPassword({email:email.value.trim(),password:password.value});
    if(!error){location.replace('/admin/');return;}
    message.textContent=error.status===429?'محاولات كتير. استنى شوية وجرّب تاني.':'تعذّر تسجيل الدخول. راجع البريد وكلمة المرور.';
   }finally{submit.disabled=reset.disabled=false;}
  };
  reset.onclick=async()=>{
   const email=form.elements.email;
   if(!email.reportValidity())return;
   submit.disabled=reset.disabled=true;
   try{
    const {error}=await sb.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:location.origin+'/admin/'});
    message.textContent=error?'تعذّر إرسال رابط الاستعادة دلوقتي. جرّب بعد شوية.':'لو البريد مسجّل، هيوصلك رابط لتعيين كلمة المرور.';
   }finally{submit.disabled=reset.disabled=false;}
  };
  return;
 }
 if(passwordRecovery){
  dashboard.innerHTML=`<form class="login">
   <label>كلمة المرور الجديدة<input type="password" name="newPassword" autocomplete="new-password" required></label>
   <button type="submit">حفظ كلمة المرور</button>
  </form>`;
  const form=dashboard.querySelector('form');
  const submit=form.querySelector('button');
  form.onsubmit=async event=>{
   event.preventDefault();
   submit.disabled=true;
   try{
    const {error}=await sb.auth.updateUser({password:form.elements.newPassword.value});
    if(!error){location.replace('/admin/');return;}
    message.textContent=error.code==='weak_password'?'اختار كلمة مرور أقوى.':'تعذّر حفظ كلمة المرور. اطلب رابط استعادة جديد لو الرابط انتهت مدته.';
   }finally{submit.disabled=false;}
  };
  return;
 }
 tools.innerHTML='<button id="logout">خروج</button>';
 document.querySelector('#logout').onclick=async()=>{await sb.auth.signOut();location.reload()};
 const {data:editor,error:roleError}=await sb.from('menu_editors').select('user_id').maybeSingle();
 if(roleError||!editor){message.textContent='حسابك يحتاج صلاحية مدير المنيو.';return;}
 const {data:draft,error}=await sb.from('menu_drafts').select('items').eq('branch_slug','main').maybeSingle();
 if(error){message.textContent='تعذّر قراءة المسودة.';return}
 const fallback=draft?null:await sb.from('menu_snapshots').select('items').eq('branch_slug','main').maybeSingle();
 items=structuredClone(draft?.items??fallback?.data?.items??[]);
 if(!draft&&!fallback?.data){message.textContent='تعذّر تحميل أصناف المنيو.';return}
 let preview=false;
 tools.insertAdjacentHTML('afterbegin','<button id="new">إضافة صنف</button> <button id="draft">حفظ المسودة</button> <button id="preview" aria-pressed="false">معاينة</button> <button id="publish">نشر المنيو</button> <button id="qr">رمز QR</button> ');
 function draw(){
 dashboard.innerHTML=preview?'<div class="grid">'+items.filter(i=>!i.hidden).map(i=>'<article>'+image(i)+'<h3>'+escape(i.ar)+'</h3><p>'+money(i.price)+' · '+i.kcal+' سعرة حرارية'+(!i.available?' · نفد اليوم':'')+'</p></article>').join('')+'</div>':
 '<ul>'+items.map((i,n)=>'<li><div>'+image(i)+'<span><b>'+escape(i.ar)+'</b><small>'+money(i.price)+(i.hidden?' · مخفي':i.available?'':' · نفد اليوم')+'</small></span></div><div><button data-edit="'+n+'">تعديل</button> <button data-up="'+n+'" aria-label="رفع ترتيب '+escape(i.ar)+'" '+(n?'':'disabled')+'>↑</button></div></li>').join('')+'</ul>';
 dashboard.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(Number(b.dataset.edit)));
 dashboard.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const n=Number(b.dataset.up);[items[n-1],items[n]]=[items[n],items[n-1]];draw()});
 }
 async function persist(table,btn){
 btn.disabled=true;
 try {const {error}=await sb.from(table).upsert({branch_slug:'main',items,updated_at:new Date()});message.textContent=error?'تعذّر الحفظ. راجع صلاحيات الحساب.':table==='menu_drafts'?'اتحفظت المسودة.':'المنيو اتنشر على نفس الرابط.'}
 finally{btn.disabled=false}
 }
 tools.querySelector('#draft').onclick=e=>persist('menu_drafts',e.currentTarget);
 tools.querySelector('#preview').onclick=e=>{preview=!preview;e.currentTarget.setAttribute('aria-pressed',preview);draw()};
 tools.querySelector('#publish').onclick=e=>{if(confirm('تنشر القائمة الحالية للزبائن؟'))persist('menu_snapshots',e.currentTarget)};
 tools.querySelector('#qr').onclick=async()=>{const a=document.createElement('a');a.href=await QRCode.toDataURL(location.origin+'/menu/',{width:720});a.download='medrak-menu-qr.png';a.click()};
 tools.querySelector('#new').onclick=()=>edit(-1);
 function edit(n){
 const item=items[n]??{id:crypto.randomUUID(),ar:'',en:'',price:'',kcal:'',available:true,category:'hot',image:''};
 const d=document.createElement('dialog');
 d.innerHTML='<form><h2>بيانات الصنف</h2><label>الاسم بالعربي<input name="ar" required value="'+escape(item.ar)+'"></label><label>الاسم بالإنجليزي<input name="en" required value="'+escape(item.en)+'"></label><label>القسم<select name="category">'+categories.map(([id,a])=>'<option value="'+id+'" '+(id===item.category?'selected':'')+'>'+a+'</option>').join('')+'</select></label><div class="pair"><label>السعر بالريال<input name="price" type="number" min="0" step=".01" required value="'+item.price+'"></label><label>السعرات<input name="kcal" type="number" min="0" step="1" required value="'+item.kcal+'"></label></div><label>رابط الصورة<input name="image" required pattern="/images/[A-Za-z0-9_.-]+|https://.+" value="'+escape(item.image)+'"></label><label class="check"><input type="checkbox" name="available" '+(item.available?'checked':'')+'> متاح</label><label class="check"><input type="checkbox" name="hidden" '+(item.hidden?'checked':'')+'> إخفاء الصنف</label><button type="submit">تطبيق</button> <button type="button" data-cancel>إلغاء</button></form>';
 document.body.append(d);d.addEventListener('close',()=>d.remove());d.querySelector('[data-cancel]').onclick=()=>d.close();
 d.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget);const next={...item,...Object.fromEntries(f),price:Number(f.get('price')),kcal:Number(f.get('kcal')),available:f.has('available'),hidden:f.has('hidden')};if(n<0)items.push(next);else items[n]=next;d.close();draw()};
 d.showModal();
 }
 draw();
}
if(admin)adminPage().catch(()=>{app.textContent='تعذّر فتح لوحة الإدارة. أعد تحميل الصفحة.'});
else publicMenu().catch(()=>{app.textContent=t('تعذّر تحميل المنيو.','Unable to load the menu.')});
