import {createClient} from '@supabase/supabase-js';
import QRCode from 'qrcode';
import './style.css';

const app=document.querySelector('#app');
const admin=location.pathname.startsWith('/admin');
const passwordRecovery=admin&&new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';
const sb=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_KEY);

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
const sandbox=import.meta.env.VITE_PREVIEW==='1'
const $=s=>document.querySelector(s)
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('v2:'+k))??d}catch{return d}}
function save(k,v){try{localStorage.setItem('v2:'+k,JSON.stringify(v));return true}catch{return false}}
const fav=new Set(read('favorites',[]))
let onlyFav=false, offline=false, ready=false
const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/[\p{M}\sـ-]/gu,'').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/لاتية|لاتي$/g,'لاتيه')
const picture=i=>'<img loading="lazy" src="'+(sandbox&&/^data:image\/webp;base64,/.test(i.image)?escape(i.image):url(i.image))+'" alt="">'
const paths={heart:'M12 21 3.5 12.5C-2 6 7 0 12 6c5-6 14 0 8.5 6.5Z',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',gift:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C0 9 6-4 12 9c6-13 12 0 0 0Z',moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
const bind=(selector,fn)=>document.querySelectorAll(selector).forEach(el=>el.onclick=()=>fn(el))
const topBar=()=>'<a href="/menu/"><img src="/images/logo.png" alt="مدراك"></a>'
function modal(html){
 const d=document.createElement('dialog')
 d.innerHTML='<button class="close" aria-label="'+t('إغلاق','Close')+'">×</button>'+html
 document.body.append(d)
 d.onclose=()=>d.remove()
 d.querySelector('.close').onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d&&e.clientX<d.getBoundingClientRect().left)d.close()}
 d.showModal()
 return d
}
const tone=()=>document.documentElement.classList.toggle('night',read('night',false))
function shell(){
 document.documentElement.lang=t('ar','en')
 document.documentElement.dir=t('rtl','ltr')
 tone()
 app.innerHTML=`<header class="wrap mast">${topBar()}<div class="actions">
 ${sandbox&&parent===window?'<a href="/admin/">'+t('تجربة الإدارة','Try editor')+'</a>':''}
 <button id="tone" aria-label="${t('تغيير المظهر','Theme')}">${icon(read('night',false)?'sun':'moon')}</button>
 <button id="lang">${t('English','العربية')}</button></div></header>
 <main class="wrap"><div class="hero"><div><h1>${t('قائمة مدراك','Medrak menu')}</h1><p>${t('حيث تدرك معنى القهوة','Discover the meaning of coffee')}</p></div></div>
 <a class="reward" href="https://nuqtaty.com/w/mdrak-medrak">${icon('gift')}<span><b>${t('ولاء مدراك','Medrak Rewards')}</b><small>${t('اجمع الأختام واستمتع بمشروب هدية','Collect stamps for a complimentary drink')}</small></span><strong>${t('احفظ بطاقتك','Get your card')}</strong></a>
 <div class="dock"><nav aria-label="${t('الأقسام','Categories')}">${tabs.map(([a,b],n)=>'<button data-tab="'+n+'">'+t(a,b)+'</button>').join('')}</nav>
 <div class="actions"><label class="search">${icon('search')}<input type="search" id="query" aria-label="${t('بحث','Search')}" placeholder="${t('ابحث في كل الأصناف','Search all items')}"></label>
 <button id="likes" aria-label="${t('المفضلة','Favorites')}">${icon('heart')}</button></div></div>
 <div id="notice" role="status"></div><div id="results"><div class="grid">${'<div class="loading"></div>'.repeat(4)}</div></div></main>
 <footer class="wrap">مدراك &nbsp; · &nbsp; MEDRAK <button onclick="window.scrollTo(0,0)">↑ ${t('للأعلى','Top')}</button></footer>`
 $('#lang').onclick=()=>{en=!en;localStorage.setItem('medrak-lang',t('ar','en'));shell();renderMenu()}
 $('#tone').onclick=()=>{save('night',!read('night',false));tone();$('#tone').innerHTML=icon(read('night',false)?'sun':'moon')}
 const reset=()=>{if($('.dock').getBoundingClientRect().top<=1)window.scrollTo(0,window.scrollY+$('#notice').getBoundingClientRect().top-$('.dock').offsetHeight)}
 $('#query').value=query
 $('#query').oninput=e=>{query=e.target.value;tab=0;onlyFav=false;renderMenu();reset()}
 bind('[data-tab]',b=>{tab=+b.dataset.tab;onlyFav=false;query=$('#query').value='';renderMenu();reset();b.scrollIntoView({block:'nearest',inline:'nearest'})})
 $('#likes').onclick=()=>{onlyFav=!onlyFav;tab=0;query=$('#query').value='';renderMenu();reset()}
}
function renderMenu(){
 if(!ready)return
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',!onlyFav&&tab===+b.dataset.tab))
 $('#likes').setAttribute('aria-pressed',onlyFav)
 const found=items.filter(i=>!i.hidden&&(!onlyFav||fav.has(i.id))&&normalize(i.ar+' '+i.en).includes(normalize(query)))
 $('#notice').textContent=offline?t('آخر نسخة محفوظة • تحقق من الاتصال','Saved menu • Check connection'):query?t('نتائج البحث في كل الأقسام','Results across all categories')+' · '+found.length:''
 $('#results').innerHTML=categories.map(([id,a,b,g])=>{
 const list=found.filter(i=>i.category===id)
 if((tab&&tab!==g)||!list.length)return ''
 return `<section class="group"><h2>${escape(t(a,b))} <small>${list.length}</small></h2><div class="grid">${list.map(i=>{
 const n=items.indexOf(i)
 return `<article><button class="product" data-open="${n}">${picture(i)}${!i.available?'<em>'+t('نفد اليوم','Sold out')+'</em>':''}<b>${escape(t(i.ar,i.en))}</b><span>${money(i.price)}</span><small>${Number(i.kcal).toLocaleString(t('ar-SA','en'))} ${t('سعرة حرارية','kcal')}</small></button><button class="like" data-like="${n}" aria-label="${escape(t('مفضلة ','Favorite ')+t(i.ar,i.en))}" aria-pressed="${fav.has(i.id)}">${icon('heart')}</button></article>`
 }).join('')}</div></section>`
 }).join('')||`<div class="empty">${onlyFav?t('اضغط على القلب لحفظ أصنافك المفضلة','Tap a heart to save favorites'):t('لا توجد أصناف مطابقة','No results')} <button id="clear">${t('عرض الكل','Show all')}</button></div>`
 bind('#clear',()=>$('[data-tab="0"]').click())
 bind('[data-like]',b=>{const id=items[b.dataset.like].id;fav.has(id)?fav.delete(id):fav.add(id);save('favorites',[...fav]);if(onlyFav)renderMenu();else b.setAttribute('aria-pressed',fav.has(id))})
 bind('[data-open]',b=>{
 const i=items[b.dataset.open]
 modal(`<div class="detail">${picture(i)}<h2>${escape(t(i.ar,i.en))}</h2><small>${escape(t(i.en,i.ar))}</small><p>${escape(t(i.desc,i.descEn))}</p><b>${money(i.price)}</b> · ${i.kcal} ${t('سعرة حرارية','kcal')} ${i.available?'':t(' · نفد اليوم',' · Sold out')}</div>`)
 })
}
async function publicMenu(){
 shell()
 const key='cache:'+branch
 try{
 const {data,error}=await sb.rpc('read_branch_menu',{requested_branch:branch})
 if(error||!Array.isArray(data))throw Error()
 items=data;save(key,items)
 }catch{offline=true;items=read(key,null)}
 if(sandbox&&branch==='main')items=read('published',null)?.items??items
 if(!items?.length){$('#results').innerHTML='<p>'+t('القائمة غير متاحة الآن','Menu unavailable')+'</p><button id="retry">'+t('حاول مجددًا','Retry')+'</button>';$('#retry').onclick=()=>location.reload();return}
 ready=true;renderMenu()
}
async function adminPage(){
 if(sandbox)return editorPage()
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
 return editorPage()
}
async function editorPage(){
 const fetchRow=async table=>{
 const {data,error}=await sb.from(table).select('items,updated_at').eq('branch_slug','main').maybeSingle()
 if(error)throw error
 return data
 }
 let live,draft
 if(sandbox){
 const {data,error}=await sb.rpc('read_branch_menu',{requested_branch:'main'})
 live=read('published',null)??{items:data||read('cache:main',[]),updated_at:null}
 if(error&&!live.items.length)throw error
 draft=read('draft',null)
 }else [live,draft]=await Promise.all([fetchRow('menu_snapshots'),fetchRow('menu_drafts')])
 if(!live?.items?.length)throw Error()
 const newer=draft&&(!live.updated_at||Date.parse(draft.updated_at)>Date.parse(live.updated_at))
 items=structuredClone(newer?draft.items:live.items)
 let dirty=false,filter='',state='',term='',busy=false,drag,undo=[]
 const cats=()=>categories.map(([id,a])=>'<option value="'+id+'">'+escape(a)+'</option>').join('')
 app.innerHTML=`<main class="wrap admin"><header class="mast">${topBar()}<div class="actions"><a href="/menu/">فتح المنيو ↗</a><button id="qr">QR</button>${sandbox?'':'<button id="logout">خروج</button>'}</div></header>
 ${sandbox?'<aside>نسخة تجريبية · التعديلات والنشر على هذا المتصفح فقط</aside>':''}
 <div class="heading"><h1>إدارة المنيو</h1><button id="new" class="primary">＋ إضافة صنف</button></div>
 <div id="stats"></div>
 <div id="filters"><input id="find" type="search" placeholder="بحث باسم الصنف" aria-label="بحث باسم الصنف"><select id="category" aria-label="القسم"><option value="">كل الأقسام</option>${cats()}</select><select id="state" aria-label="الحالة"><option value="">كل الحالات</option><option value="ok">متاح</option><option value="off">نفد اليوم</option><option value="hide">مخفي</option></select></div>
 <div id="list"></div>
 <div id="tools"><span id="message" role="status"></span><button id="undo">تراجع</button><button id="draft">حفظ المسودة</button><button id="preview">معاينة</button><button id="publish">مراجعة ونشر</button></div></main>`
 const message=$('#message')
 if(!sandbox)$('#logout').onclick=async()=>{if(!dirty||confirm('خروج دون حفظ؟')){dirty=false;await sb.auth.signOut();location.reload()}}
 const status=i=>i.hidden?'hide':i.available?'ok':'off'
 function changes(){
 const fields={price:'السعر',ar:'الاسم',en:'الإنجليزية',hidden:'الإخفاء',available:'التوفر',category:'القسم',kcal:'السعرات',image:'الصورة',desc:'الوصف',descEn:'الوصف الإنجليزي'}
 const out=[]
 for(const i of items){
 const old=live.items.find(x=>x.id===i.id)
 const fieldsChanged=old?Object.keys(fields).filter(k=>(old[k]??'')!==(i[k]??'')).map(k=>k==='price'?'السعر من '+old.price+' إلى '+i.price+' ر.س':fields[k]):['صنف جديد']
 if(fieldsChanged.length)out.push(i.ar+' · '+fieldsChanged.join('، '))
 }
 if(items.some((i,n)=>live.items[n]?.id!==i.id))out.push('تغيير ترتيب القائمة أو عدد الأصناف')
 return out
 }
 function draw(){
 $('#stats').innerHTML=[['الأصناف',items.length],['متاح',items.filter(i=>status(i)==='ok').length],['نفد اليوم',items.filter(i=>status(i)==='off').length],['مخفي',items.filter(i=>i.hidden).length]].map(([s,n])=>'<div>'+s+'<b>'+n+'</b></div>').join('')
 $('#list').innerHTML=categories.filter(([id])=>!filter||filter===id).map(([id,a])=>{
 const all=items.filter(i=>i.category===id)
 const rows=all.filter(i=>(!state||state===status(i))&&normalize(i.ar+i.en).includes(normalize(term)))
 if(!rows.length)return ''
 return '<h2>'+escape(a)+'</h2>'+rows.map(i=>{
 const n=items.indexOf(i),idx=all.indexOf(i)
 return `<div class="row" draggable="true" data-row="${n}">${picture(i)}<div class="name"><b>${escape(i.ar)}</b><small>${escape(i.en)}${i.hidden?' · مخفي':''}</small></div>
 <label><input type="number" aria-label="سعر ${escape(i.ar)}" data-price="${n}" min="0" step=".01" required value="${i.price}"> ر.س</label>
 <button data-stock="${n}" class="${i.available?'available':'out'}">${i.available?'متاح':'نفد اليوم'}</button>
 <div><button data-edit="${n}">تعديل</button><button data-copy="${n}">نسخ</button>
 <button aria-label="رفع" data-move="${n}" data-to="${items.indexOf(all[idx-1])}" ${idx?'':'disabled'}>↑</button><button aria-label="خفض" data-move="${n}" data-to="${items.indexOf(all[idx+1])}" ${idx===all.length-1?'disabled':''}>↓</button></div></div>`
 }).join('')
 }).join('')||'<p>لا توجد أصناف مطابقة</p>'
 $('#undo').disabled=!undo.length
 $('#publish').disabled=!changes().length||busy
 bind('[data-edit]',b=>edit(+b.dataset.edit))
 bind('[data-copy]',b=>edit(-1,items[b.dataset.copy]))
 bind('[data-stock]',b=>change(()=>{const i=items[b.dataset.stock];i.available=!i.available}))
 const swap=(a,b)=>{if(a!==b&&items[a]?.category===items[b]?.category)change(()=>{[items[a],items[b]]=[items[b],items[a]]})}
 bind('[data-move]',b=>swap(+b.dataset.move,+b.dataset.to))
 document.querySelectorAll('[data-row]').forEach(r=>{
 r.ondragstart=()=>drag=+r.dataset.row;r.ondragover=e=>e.preventDefault()
 r.ondrop=e=>{e.preventDefault();swap(drag,+r.dataset.row)}
 })
 document.querySelectorAll('[data-price]').forEach(el=>el.onchange=()=>{
 const i=items[el.dataset.price]
 if(!el.reportValidity()){el.value=i.price;return}
 change(()=>i.price=el.valueAsNumber)
 })
 }
 function change(fn){
 if(busy)return
 undo.push(structuredClone(items));if(undo.length>15)undo.shift()
 fn();dirty=true;draw();message.textContent='تغييرات غير محفوظة'
 if(sandbox)persist(false)
 }
 $('#undo').onclick=()=>{if(undo.length&&!busy){items=undo.pop();dirty=true;draw();message.textContent='تم التراجع';if(sandbox)persist(false)}}
 window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
 async function persist(publish){
 if(busy)return
 busy=true;$('#list').inert=true;$('#tools').inert=true;$('#new').disabled=true
 try{
 const row={items:structuredClone(items),updated_at:new Date().toISOString()}
 if(sandbox){
 if(read('published',null)?.updated_at!==(live.updated_at??undefined)||read('draft',null)?.updated_at!==draft?.updated_at)throw Error()
 if(!save(publish?'published':'draft',row))throw Error()
 if(publish&&!save('draft',row))localStorage.removeItem('v2:draft')
 }else{
 const [latest,work]=await Promise.all([fetchRow('menu_snapshots'),fetchRow('menu_drafts')])
 if(latest?.updated_at!==live.updated_at||work?.updated_at!==draft?.updated_at)throw Error()
 const old=publish?live:draft
 const table=sb.from(publish?'menu_snapshots':'menu_drafts')
 const request=old?table.update(row).eq('branch_slug','main').eq('updated_at',old.updated_at):table.insert({...row,branch_slug:'main'})
 const result=await request.select('updated_at').single()
 if(result.error)throw result.error
 row.updated_at=result.data.updated_at
 }
 if(publish)live=row
 if(!publish||sandbox)draft=sandbox?read('draft',null):row
 dirty=false;message.textContent=publish?(sandbox?'تم النشر التجريبي فقط':'تم النشر'):'حُفظت المسودة'
 }catch{dirty=true;message.textContent='تعذر الحفظ. راجع المساحة أو افتح نسخة حديثة في تبويب آخر.'}
 finally{busy=false;$('#list').inert=false;$('#tools').inert=false;$('#new').disabled=false;draw()}
 }
 $('#draft').onclick=()=>persist(false)
 $('#publish').onclick=()=>{
 const d=modal('<h2>مراجعة التغييرات</h2>'+changes().map(c=>'<p>'+escape(c)+'</p>').join('')+'<button class="primary" id="yes">'+(sandbox?'نشر تجريبي على جهازي':'تأكيد النشر للجميع')+'</button>')
 $('#yes').onclick=()=>{d.close();persist(true)}
 }
 $('#preview').onclick=()=>{
 const d=modal('<iframe title="معاينة الموبايل" src="/menu/?preview=1"></iframe>')
 const f=d.querySelector('iframe')
 f.onload=()=>f.contentWindow.postMessage({menu:items},location.origin)
 }
 $('#find').oninput=e=>{term=e.target.value;draw()}
 $('#category').onchange=e=>{filter=e.target.value;draw()}
 $('#state').onchange=e=>{state=e.target.value;draw()}
 $('#qr').onclick=async()=>{const a=document.createElement('a');a.href=await QRCode.toDataURL('https://medrak-menu.pages.dev/menu/',{width:1080});a.download='medrak-menu.png';a.click()}
 $('#new').onclick=()=>edit(-1)
 function edit(n,copy){
 const item=items[n]??(copy?{...copy,id:crypto.randomUUID(),ar:copy.ar+' نسخة',hidden:true}:{id:crypto.randomUUID(),ar:'',en:'',price:'',kcal:'',available:true,category:filter||'hot',image:''});
 const d=document.createElement('dialog');
 d.innerHTML='<form><h2>بيانات الصنف</h2><label>الاسم بالعربي<input name="ar" required value="'+escape(item.ar)+'"></label><label>الاسم بالإنجليزي<input name="en" required value="'+escape(item.en)+'"></label><label>القسم<select name="category">'+categories.map(([id,a])=>'<option value="'+id+'" '+(id===item.category?'selected':'')+'>'+a+'</option>').join('')+'</select></label><div class="pair"><label>السعر بالريال<input name="price" type="number" min="0" step=".01" required value="'+item.price+'"></label><label>السعرات<input name="kcal" type="number" min="0" step="1" required value="'+item.kcal+'"></label></div><label>رابط الصورة<input name="image" required pattern="/images/[A-Za-z0-9_.-]+|https://.+" value="'+escape(item.image)+'"></label><label class="check"><input type="checkbox" name="available" '+(item.available?'checked':'')+'> متاح</label><label class="check"><input type="checkbox" name="hidden" '+(item.hidden?'checked':'')+'> إخفاء الصنف</label><button type="submit">تطبيق</button> <button type="button" data-cancel>إلغاء</button></form>';
 document.body.append(d);d.addEventListener('close',()=>d.remove());d.querySelector('[data-cancel]').onclick=()=>d.close();
 d.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget);const next={...item,...Object.fromEntries(f),price:Number(f.get('price')),kcal:Number(f.get('kcal')),available:f.has('available'),hidden:f.has('hidden')};change(()=>{if(n<0)items.push(next);else items[n]=next});d.close()};
 const form=d.querySelector('form')
 form.querySelector('.pair').insertAdjacentHTML('afterend','<label>الوصف والمكونات<input name="desc" value="'+escape(item.desc)+'"></label><label>الوصف بالإنجليزية<input name="descEn" value="'+escape(item.descEn)+'"></label>')
 const field=form.elements.image
 field.removeAttribute('pattern')
 field.oninput=()=>field.setCustomValidity(url(field.value)==='/images/logo.png'&&field.value!=='/images/logo.png'?'أدخل رابط صورة صحيح':'')
 if(sandbox){
 const file=document.createElement('input')
 file.type='file';file.accept='image/jpeg,image/webp,image/png'
 field.parentElement.after(file)
 file.onchange=async()=>{
 if(!file.files.length)return
 const submit=form.querySelector('[type=submit]')
 submit.disabled=true
 try{
 const im=await createImageBitmap(file.files[0])
 const c=document.createElement('canvas');c.width=c.height=600
 const side=Math.min(im.width,im.height)
 c.getContext('2d').drawImage(im,(im.width-side)/2,(im.height-side)/2,side,side,0,0,600,600)
 im.close()
 field.value=c.toDataURL('image/webp',.82);field.setCustomValidity('')
 }catch{alert('تعذر فتح الصورة')}finally{submit.disabled=false}
 }
 }
 d.showModal();
 }
 draw()
 message.textContent=!newer&&draft&&JSON.stringify(live.items)!==JSON.stringify(draft.items)?'تم فتح المنشور لأن المسودة أقدم':'المنيو جاهز'
}
if(admin)adminPage().catch(()=>{app.textContent='تعذّر فتح لوحة الإدارة. أعد تحميل الصفحة.'})
else if(window.parent!==window&&location.search==='?preview=1'){
 shell()
 window.onmessage=e=>{if(e.origin===location.origin&&e.source===parent&&Array.isArray(e.data?.menu)){items=e.data.menu;ready=true;renderMenu()}}
}else publicMenu()
