import {createClient} from '@supabase/supabase-js';
import QRCode from 'qrcode';
import './style.css';

const app=document.querySelector('#app');
const admin=location.pathname.startsWith('/admin');
const passwordRecovery=admin&&new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';
const sb=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_KEY);

const branch=new URLSearchParams(location.search).get('branch')||'main';
let categories=[
 ['hot','المشروبات الساخنة','Hot drinks',1],['cold','المشروبات الباردة','Iced drinks',2],
 ['filter-hot','قهوة مقطّرة حارة','Hot filter coffee',3],['filter-cold','قهوة مقطّرة باردة','Iced filter coffee',3],
 ['cheesecake','تشيز كيك','Cheesecake',4],['cakes','الكيك','Cakes',4],
 ['croissant','كرواسون','Croissants',4],['cookies-loaf','الكوكيز والكيك الإنجليزي','Cookies & loaf cakes',4]];
const tabs=[['الكل','All'],['ساخن','Hot'],['بارد','Iced'],['قهوة مقطّرة','Filter coffee'],['الحلا والمخبوزات','Bakery']];
const defaults={categories,title:'قائمة مدراك',titleEn:'Medrak menu',subtitle:'حيث تدرك معنى القهوة',subtitleEn:'Discover the meaning of coffee',reward:'اجمع الأختام واستمتع بمشروب هدية',rewardEn:'Collect stamps for a complimentary drink',link:'https://nuqtaty.com/w/mdrak-medrak',color:'#6f331d',cream:'#fbf6ee',cover:'/images/cover.webp',logo:'/images/logo.png',hours:'',social:'',map:'',offer:'',font:'Naskh'}
let config=structuredClone(defaults),searchTimer
function configure(settings){
 config={...structuredClone(defaults),...settings}
 categories=config.categories
}
function hit(kind,product=''){
 if(!sandbox&&!admin&&parent===window&&location.hostname==='medrak-menu.pages.dev'&&branch==='main')
 sb.rpc('medrak_hit',{kind,product}).then(()=>{},()=>{})
}
const escape=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=(v)=>typeof v==='string'&&(/^\/images\/[\w.-]+$/.test(v)||v.startsWith('https://'))?escape(v):'/images/logo.png';
let en=!admin&&localStorage.getItem('medrak-lang')==='en', tab=0, items=[], query='';
const t=(a,b)=>en?b:a;
const money=(v)=>new Intl.NumberFormat(en?'en-SA':'ar-SA',{maximumFractionDigits:2}).format(v)+' '+t('ر.س','SAR');
const calories=(v)=>Number(v).toLocaleString(t('ar-SA','en'))+' '+t('سعرة حرارية','kcal');
const sandbox=import.meta.env.VITE_PREVIEW==='1'
const $=s=>document.querySelector(s)
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('v2:'+k))??d}catch{return d}}
function save(k,v){try{localStorage.setItem('v2:'+k,JSON.stringify(v));return true}catch{return false}}
const fav=new Set(read('favorites',[]))
let onlyFav=false, offline=false, ready=false
const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/[\p{M}\sـ-]/gu,'').replace(/ة/g,'ه').replace(/ى/g,'ي')
const picture=i=>'<img loading="lazy" src="'+(sandbox&&/^data:image\/webp;base64,/.test(i.image)?escape(i.image):url(i.image))+'" alt="">'
const paths={heart:'M12 21 3.5 12.5C-2 6 7 0 12 6c5-6 14 0 8.5 6.5Z',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',gift:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C0 9 6-4 12 9c6-13 12 0 0 0Z',moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
const bind=(selector,fn)=>document.querySelectorAll(selector).forEach(el=>el.onclick=()=>fn(el))
const topBar=()=>'<a href="/menu/"><img src="'+url(config.logo)+'" alt="مدراك"></a>'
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
 const css=document.documentElement.style
 css.setProperty('--brand',config.color);css.setProperty('--base',config.cream)
 css.setProperty('--heading',config.font==='Arial'?'Arial':'Naskh')
 app.innerHTML=`<header class="wrap mast">${topBar()}<div class="actions">
 ${sandbox&&parent===window?'<a href="/admin/">'+t('تجربة الإدارة','Try editor')+'</a>':''}
 <button id="tone" aria-label="${t('تغيير المظهر','Theme')}">${icon(read('night',false)?'sun':'moon')}</button>
 <button id="lang">${t('English','العربية')}</button></div></header>
 <main class="wrap"><div class="hero"><div><h1>${escape(t(config.title,config.titleEn))}</h1><p>${escape(t(config.subtitle,config.subtitleEn))}</p></div></div>
 <a class="reward" href="${url(config.link)}">${icon('gift')}<span><b>${t('ولاء مدراك','Medrak Rewards')}</b><small>${escape(t(config.reward,config.rewardEn))}</small></span><strong>${t('احفظ بطاقتك','Get your card')}</strong></a>
 ${config.offer?'<aside>'+escape(config.offer)+'</aside>':''}<div class="dock"><nav aria-label="${t('الأقسام','Categories')}">${tabs.map(([a,b],n)=>'<button data-tab="'+n+'">'+t(a,b)+'</button>').join('')}</nav>
 <div class="actions"><label class="search">${icon('search')}<input type="search" id="query" aria-label="${t('بحث','Search')}" placeholder="${t('ابحث في كل الأصناف','Search all items')}"></label>
 <button id="likes" aria-label="${t('المفضلة','Favorites')}">${icon('heart')}</button></div></div>
 <div id="notice" role="status"></div><div id="results"><div class="grid">${'<div class="loading"></div>'.repeat(4)}</div></div></main>
 <footer class="wrap">مدراك &nbsp; · &nbsp; MEDRAK ${escape(config.hours)} ${config.social?'<a href="'+url(config.social)+'">'+t('تواصل معنا','Social')+'</a>':''} ${config.map?'<a href="'+url(config.map)+'">'+t('الموقع','Directions')+'</a>':''}<button onclick="window.scrollTo(0,0)">↑ ${t('للأعلى','Top')}</button></footer>`
 if(config.cover!==defaults.cover&&url(config.cover)!=='/images/logo.png')$('.hero').style.backgroundImage='linear-gradient(270deg,#22100899,transparent),url('+JSON.stringify(config.cover)+')'
 $('.reward').onclick=()=>hit('reward')
 $('#lang').onclick=()=>{en=!en;localStorage.setItem('medrak-lang',t('ar','en'));shell();renderMenu()}
 $('#tone').onclick=()=>{save('night',!read('night',false));tone();$('#tone').innerHTML=icon(read('night',false)?'sun':'moon')}
 const reset=()=>{if($('.dock').getBoundingClientRect().top<=1)window.scrollTo(0,window.scrollY+$('#notice').getBoundingClientRect().top-$('.dock').offsetHeight)}
 $('#query').value=query
 $('#query').oninput=e=>{query=e.target.value;tab=0;onlyFav=false;renderMenu();reset()
 clearTimeout(searchTimer)
 searchTimer=setTimeout(()=>{
 if(query.trim().length<2||!ready)return
 const btn=$('[data-open]')
 hit(btn?'search':'miss')
 if(btn&&!document.querySelectorAll('[data-open]')[1])hit('match',items[btn.dataset.open].id)
 },800)}
 bind('[data-tab]',b=>{tab=+b.dataset.tab;onlyFav=false;query=$('#query').value='';renderMenu();reset();b.scrollIntoView({block:'nearest',inline:'nearest'})})
 $('#likes').onclick=()=>{onlyFav=!onlyFav;tab=0;query=$('#query').value='';renderMenu();reset()}
}
function renderMenu(){
 if(!ready)return
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',!onlyFav&&tab===+b.dataset.tab))
 $('#likes').setAttribute('aria-pressed',onlyFav)
 const found=items.filter(i=>!i.hidden&&!categories.find(c=>c[0]===i.category)?.[4]&&(!onlyFav||fav.has(i.id))&&normalize(i.ar+' '+i.en).includes(normalize(query)))
 $('#notice').textContent=offline?t('آخر نسخة محفوظة • تحقق من الاتصال','Saved menu • Check connection'):query?t('نتائج البحث في كل الأقسام','Results across all categories')+' · '+found.length:''
 $('#results').innerHTML=categories.map(([id,a,b,g])=>{
 const list=found.filter(i=>i.category===id)
 if((tab&&tab!==g)||!list.length)return ''
 return `<section class="group"><h2>${escape(t(a,b))} <small>${list.length}</small></h2><div class="grid">${list.map(i=>{
 const n=items.indexOf(i)
 return `<article><button class="product" data-open="${n}">${picture(i)}${!i.available?'<em>'+t('نفد اليوم','Sold out')+'</em>':''}<b>${escape(t(i.ar,i.en))}</b><strong class="price">${money(i.price)}</strong><small class="calories">${calories(i.kcal)}</small></button><button class="like" data-like="${n}" aria-label="${escape(t('مفضلة ','Favorite ')+t(i.ar,i.en))}" aria-pressed="${fav.has(i.id)}">${icon('heart')}</button></article>`
 }).join('')}</div></section>`
 }).join('')||`<div class="empty">${onlyFav?t('اضغط على القلب لحفظ أصنافك المفضلة','Tap a heart to save favorites'):t('لا توجد أصناف مطابقة','No results')} <button id="clear">${t('عرض الكل','Show all')}</button></div>`
 bind('#clear',()=>$('[data-tab="0"]').click())
 bind('[data-like]',b=>{const id=items[b.dataset.like].id;fav.has(id)?fav.delete(id):fav.add(id);save('favorites',[...fav]);if(onlyFav)renderMenu();else b.setAttribute('aria-pressed',fav.has(id))})
 bind('[data-open]',b=>{
 const i=items[b.dataset.open];hit('open',i.id)
 modal(`<div class="detail">${picture(i)}<h2>${escape(t(i.ar,i.en))}</h2><small>${escape(t(i.en,i.ar))}</small><strong class="price">${money(i.price)}</strong>${i.available?'':`<small>${t('نفد اليوم','Sold out')}</small>`}<p>${escape(t(i.desc,i.descEn))}</p><small class="calories">${calories(i.kcal)}</small></div>`)
 })
}
async function publicMenu(){
 shell()
 const key='cache:'+branch
 try{
 const [{data,error},theme]=await Promise.all([sb.rpc('read_branch_menu',{requested_branch:branch}),sb.from('menu_snapshots').select('settings').eq('branch_slug','main').single()])
 if(error||!Array.isArray(data))throw Error()

 if(theme.error)throw Error()
 configure(theme.data.settings)
 items=data;save(key,items);save('settings:'+branch,config)
 }catch{offline=true;configure(read('settings:'+branch,{}));items=read(key,null)}
 if(sandbox&&branch==='main')items=read('published',null)?.items??items
 if(!items?.length){$('#results').innerHTML='<p>'+t('القائمة غير متاحة الآن','Menu unavailable')+'</p><button id="retry">'+t('حاول مجددًا','Retry')+'</button>';$('#retry').onclick=()=>location.reload();return}
 if(sandbox)configure(read('published',null)?.settings??config)
 shell();ready=true;renderMenu();if(!offline)hit(en?'view_en':'view_ar')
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
const labels={title:'عنوان المنيو',titleEn:'العنوان بالإنجليزية',subtitle:'العبارة الترحيبية',subtitleEn:'العبارة بالإنجليزية',reward:'نص الولاء',rewardEn:'الولاء بالإنجليزية',link:'رابط الولاء',color:'اللون الأساسي',cream:'لون الخلفية',logo:'الشعار',cover:'صورة الغلاف',offer:'عرض موسمي',hours:'مواعيد العمل',map:'رابط الموقع',social:'رابط التواصل',font:'خط العناوين'}
async function upload(canvas){
 if(sandbox)return canvas.toDataURL('image/webp',.85)
 const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.86))
 const bucket=sb.storage.from('medrak-menu')
 const {data,error}=await bucket.upload(crypto.randomUUID()+'.webp',file,{contentType:'image/webp'})
 if(error)throw error
 return bucket.getPublicUrl(data.path).data.publicUrl
}
async function insights(){
 const d=modal('<h2>إحصائيات المنيو</h2><div id="numbers">جارٍ التحميل…</div>')
 const out=d.querySelector('#numbers')
 if(sandbox){out.textContent='متاحة في الإدارة الفعلية فقط';return}
 const date=ms=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Riyadh'}).format(new Date(ms))
 const rows=[]
 for(let offset=0;;offset+=500){
 const {data,error}=await sb.from('menu_counts').select('*').gte('day',date(Date.now()-29*86400000)).order('day').order('hour').order('event').order('item').range(offset,offset+499)
 if(error){out.textContent='تعذر تحميل الإحصائيات';return}
 rows.push(...data)
 if(data.length<500)break
 }
 const sum=(key,list=rows)=>list.filter(x=>x.event===key).reduce((a,x)=>a+x.total,0)
 const rank=key=>items.map(i=>[i.ar,sum(key,rows.filter(x=>x.item===i.id))]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([ar,n])=>'<p>'+escape(ar)+' · '+n+'</p>').join('')||'لا توجد بيانات بعد'
 const views=rows.filter(x=>x.event.startsWith('view_'))
 const totals=list=>list.reduce((s,x)=>s+x.total,0)
 const peak=Array.from({length:24},(_,h)=>[h,totals(views.filter(x=>x.hour===h))]).sort((a,b)=>b[1]-a[1])[0]
 out.innerHTML=`<small>آخر ٣٠ يومًا بتوقيت الرياض · أعداد تقريبية لمرات الفتح</small>
 <p>اليوم · ${totals(views.filter(x=>x.day===date(Date.now())))}</p><p>الزيارات · ${totals(views)} (عربي ${sum('view_ar')} / إنجليزي ${sum('view_en')})</p>
 <p>ساعة الذروة · ${peak[1]?peak[0]+':00':'—'}</p>
 <p>نقرات الولاء · ${sum('reward')}</p><p>عمليات البحث · ${sum('search')+sum('miss')} منها ${sum('miss')} بدون نتائج</p>
 <h3>الأكثر فتحًا</h3>${rank('open')}<h3>الأكثر ظهورًا كنتيجة بحث وحيدة</h3>${rank('match')}`
}

async function editorPage(){
 const fetchRow=async table=>{
 const {data,error}=await sb.from(table).select('items,updated_at,settings').eq('branch_slug','main').maybeSingle()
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
 configure(structuredClone((newer?draft:live).settings))
 let timer
 let dirty=false,filter='',state='',term='',busy=false,drag,undo=[]
 const cats=()=>categories.map(([id,a])=>'<option value="'+id+'">'+escape(a)+'</option>').join('')
 app.innerHTML=`<main class="wrap admin"><header class="mast">${topBar()}<div class="actions"><a href="/menu/">فتح المنيو ↗</a><button id="qr">QR</button>${sandbox?'':'<button id="logout">خروج</button>'}</div></header>
 ${sandbox?'<aside>نسخة تجريبية · التعديلات والنشر على هذا المتصفح فقط</aside>':''}
 <div class="heading"><h1>إدارة المنيو</h1><button id="new" class="primary">＋ إضافة صنف</button></div>
 <div id="stats"></div><div class="manage"><button id="sections">الأقسام</button><button id="brand">هوية المنيو</button><button id="insights">الإحصائيات</button><button id="history">النسخ السابقة</button><button id="batch">تعديل جماعي</button></div>
 <div id="filters"><input id="find" type="search" placeholder="بحث باسم الصنف" aria-label="بحث باسم الصنف"><select id="category" aria-label="القسم"><option value="">كل الأقسام</option>${cats()}</select><select id="state" aria-label="الحالة"><option value="">كل الحالات</option><option value="ok">متاح</option><option value="off">نفد اليوم</option><option value="hide">مخفي</option></select></div>
 <div id="list"></div>
 <div id="tools"><span id="message" role="status"></span><button id="undo">تراجع</button><button id="draft">حفظ المسودة</button><button id="preview">معاينة</button><button id="publish">مراجعة ونشر</button></div></main>`
 const message=$('#message')
 if(!sandbox)$('#logout').onclick=async()=>{if(!dirty||confirm('خروج دون حفظ؟')){dirty=false;await sb.auth.signOut();location.reload()}}
 const status=i=>i.hidden||categories.find(c=>c[0]===i.category)?.[4]?'hide':i.available?'ok':'off'
 function changes(){
 const fields={price:'السعر',ar:'الاسم',en:'الإنجليزية',hidden:'الإخفاء',available:'التوفر',category:'القسم',kcal:'السعرات',image:'الصورة',desc:'الوصف',descEn:'الوصف الإنجليزي'}
 const out=[]
 const base={...defaults,...live.settings}
 for(const k of Object.keys(defaults))if(JSON.stringify(base[k])!==JSON.stringify(config[k]))out.push(k==='categories'?'تغييرات في الأقسام':'تعديل '+labels[k])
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
 undo.push(structuredClone({items,config}));if(undo.length>15)undo.shift()
 fn();refreshCats();dirty=true;draw();message.textContent='تغييرات غير محفوظة'
 schedule()
 }
 $('#undo').onclick=()=>{if(undo.length&&!busy){const prev=undo.pop();items=prev.items;configure(prev.config);refreshCats();dirty=true;draw();message.textContent='تم التراجع';schedule()}}
 window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
 function schedule(){
 clearTimeout(timer)
 if(sandbox)persist(false)
 else timer=setTimeout(()=>{if(dirty&&!document.querySelector('dialog')&&!document.activeElement.matches('[data-price]'))persist(false);else if(dirty)schedule()},1800)
 }
 async function persist(publish){
 clearTimeout(timer)
 if(busy)return
 $('.manage').inert=true;busy=true;$('#list').inert=true;$('#tools').inert=true;$('#new').disabled=true
 try{
 const row={settings:structuredClone(config),items:structuredClone(items),updated_at:new Date().toISOString()}
 if(sandbox){
 if(read('published',null)?.updated_at!==(live.updated_at??undefined)||read('draft',null)?.updated_at!==draft?.updated_at)throw Error()
 if(!save(publish?'published':'draft',row))throw Error()
 if(publish&&!save('draft',row))localStorage.removeItem('v2:draft')
 }else{
 const {data,error}=await sb.rpc('save_medrak',{p_items:row.items,p_settings:row.settings,p_live:live.updated_at,p_draft:draft?.updated_at??null,p_publish:publish})
 if(error||!data)throw Error()
 row.updated_at=data
 }
 if(publish)live=row
 draft=row
 dirty=false;message.textContent=publish?(sandbox?'تم النشر التجريبي فقط':'تم النشر'):'حُفظت المسودة'
 }catch{dirty=true;message.textContent='تعذر الحفظ. راجع المساحة أو افتح نسخة حديثة في تبويب آخر.'}
 finally{$('.manage').inert=false;busy=false;$('#list').inert=false;$('#tools').inert=false;$('#new').disabled=false;draw()}
 }
 $('#draft').onclick=()=>persist(false)
 $('#publish').onclick=()=>{
 if(!items.some(i=>!i.hidden&&categories.some(c=>c[0]===i.category&&!c[4]))){alert('لا يمكن نشر قائمة فارغة');return}
 const d=modal('<h2>مراجعة التغييرات</h2>'+changes().map(c=>'<p>'+escape(c)+'</p>').join('')+'<button class="primary" id="yes">'+(sandbox?'نشر تجريبي على جهازي':'تأكيد النشر للجميع')+'</button>')
 $('#yes').onclick=()=>{d.close();persist(true)}
 }
 $('#preview').onclick=()=>{
 const d=modal('<iframe title="معاينة الموبايل"></iframe>')
 const f=d.querySelector('iframe')
 f.onload=()=>f.contentWindow.postMessage({menu:items,settings:config},location.origin)
 f.src='/menu/?preview=1'
 }
 function refreshCats(){
 $('#category').innerHTML='<option value="">كل الأقسام</option>'+cats()
 $('#category').value=filter
 filter=$('#category').value
 }
 $('#insights').onclick=insights
 $('#batch').onclick=()=>{
 const selected=Array.from(document.querySelectorAll('[data-row]'),r=>items[r.dataset.row])
 if(!selected.length)return
 const d=modal('<h2>تعديل نتائج الفلترة</h2><form><b>عدد الأصناف المحددة · '+selected.length+'</b><label>تغيير السعر بالريال (+ أو −)<input type="number" name="delta" step=".01" value="0" required></label><select name="mode"><option value="">نفس الحالة</option><option value="yes">متاح</option><option value="no">نفد اليوم</option><option value="hide">إخفاء</option></select><button>تطبيق على المسودة</button></form>')
 d.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 const f=new FormData(e.target),delta=Number(f.get('delta')),mode=f.get('mode')
 if(selected.some(i=>i.price+delta<0)){alert('السعر لا يمكن أن يكون سالبًا');return}
 change(()=>selected.forEach(i=>{
 i.price=Number((i.price+delta).toFixed(2))
 if(mode){i.hidden=mode==='hide';if(!i.hidden)i.available=mode==='yes'}
 }))
 d.close()
 }
 }
 $('#history').onclick=async()=>{
 const d=modal('<h2>استرجاع نسخة كمسودة</h2><div id="versions"></div>')
 const target=d.querySelector('#versions')
 if(sandbox){target.textContent='سجل النسخ متاح في الإدارة الفعلية';return}
 const {data,error}=await sb.from('menu_history').select('revision,saved_at,source').order('revision',{ascending:false}).limit(30)
 if(error){target.textContent='تعذّر التحميل';return}
 for(const entry of data){
 const b=document.createElement('button')
 b.textContent=(entry.source==='draft'?'مسودة سابقة':'منشور')+' · '+new Date(entry.saved_at).toLocaleString('ar-EG')
 b.onclick=async()=>{
 if(!confirm('استبدال المسودة بهذه النسخة؟ لن تتغير القائمة المنشورة.'))return
 const {data:v}=await sb.from('menu_history').select('items,settings').eq('revision',entry.revision).single()
 if(!v){alert('تعذر التحميل');return}
 change(()=>{items=v.items;configure(v.settings)})
 d.close()
 }
 target.append(b)
 }
 }
 $('#sections').onclick=()=>{
 const d=modal('<h2>إدارة الأقسام</h2><form><div id="cats"></div><button type="button" id="addCat">＋ قسم جديد</button><button class="primary">تطبيق</button></form>')
 const list=structuredClone(categories)
 function show(){
 $('#cats').innerHTML=list.map(([id,a,b,g,hidden],n)=>`<fieldset><div class="pair"><input aria-label="العربية" required value="${escape(a)}"><input aria-label="English" required value="${escape(b)}"></div><select aria-label="المجموعة">${tabs.slice(1).map(([name],k)=>'<option value="'+(k+1)+'" '+(g===k+1?'selected':'')+'>'+name+'</option>').join('')}</select><label><input type="checkbox" ${hidden?'checked':''}> مخفي</label> <button type="button" data-rise="${n}" ${n?'':'disabled'}>↑</button></fieldset>`).join('')
 document.querySelectorAll('#cats fieldset').forEach((row,n)=>row.oninput=()=>{
 const [a,b,h]=row.querySelectorAll('input')
 list[n]=[list[n][0],a.value.trim(),b.value.trim(),+row.querySelector('select').value,h.checked]
 })
 bind('[data-rise]',b=>{const n=+b.dataset.rise;list.splice(n-1,0,list.splice(n,1)[0]);show()})
 }
 show()
 $('#addCat').onclick=()=>{list.push([crypto.randomUUID(),'','',1]);show();$('#cats fieldset:last-child input').focus()}
 d.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 if(list.some(c=>!c[1]||!c[2])||!items.some(i=>!i.hidden&&list.find(c=>c[0]===i.category&&!c[4]))){alert('راجع الأسماء واترك قسمًا به أصناف ظاهرة');return}
 change(()=>{config.categories=categories=list})
 d.close()
 }
 }
 $('#brand').onclick=()=>{
 const d=modal('<h2>هوية المنيو</h2><form>'+Object.entries(labels).map(([key,label])=>{
 const type=['color','cream'].includes(key)?'color':['social','link','map'].includes(key)?'url':'text'
 return '<label>'+label+(key==='font'?'<select name="font"><option>Naskh</option><option>Arial</option></select>':'<input type="'+type+'" name="'+key+'" value="'+escape(config[key])+'" '+(defaults[key]?'required':'')+'>')+'</label>'+(['cover','logo'].includes(key)?'<input type="file" data-field="'+key+'" accept="image/png,image/jpeg,image/webp">':'')
 }).join('')+'<button type="button" id="reset">استعادة الهوية الأصلية</button><button class="primary">تطبيق</button></form>')
 const form=d.querySelector('form')
 form.elements.font.value=config.font
 $('#reset').onclick=()=>{for(const key in labels)form.elements[key].value=defaults[key]}
 form.onsubmit=async e=>{
 e.preventDefault()
 const next=Object.fromEntries(new FormData(form))
 if(['social','link','map'].some(k=>next[k]&&!next[k].startsWith('https://'))){alert('استخدم روابط HTTPS');return}
 form.querySelector('.primary').disabled=true
 try{
 for(const input of form.querySelectorAll('[data-field]')){
 if(!input.files.length)continue
 const im=await createImageBitmap(input.files[0]),c=document.createElement('canvas')
 c.width=Math.min(input.dataset.field==='logo'?600:1800,im.width)
 c.height=Math.round(im.height*c.width/im.width)
 if(c.height>2500)throw Error()
 c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close()
 next[input.dataset.field]=await upload(c)
 }
 if(d.open){change(()=>Object.assign(config,next));d.close()}
 }catch{alert('تعذّر رفع الصورة. اختر صورة أفقية أصغر.')}finally{form.querySelector('.primary').disabled=false}
 }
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
 {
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
 field.value=await upload(c);field.setCustomValidity('')
 }catch{alert('تعذّر تجهيز الصورة أو رفعها')}finally{submit.disabled=false}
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
 window.onmessage=e=>{if(e.origin===location.origin&&e.source===parent&&Array.isArray(e.data?.menu)){items=e.data.menu;configure(e.data.settings);shell();ready=true;renderMenu()}}
}else publicMenu()
