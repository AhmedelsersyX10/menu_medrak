import QRCode from 'qrcode';
import jsQR from 'jsqr';

const cardFormat = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[ch]));
const faults = {
  STAFF_ACCESS_REQUIRED: 'الحساب ده محتاج صلاحية كاشير.',
  ADMIN_ACCESS_REQUIRED: 'تعديل نظام الأختام متاح لمدير المنيو.',
  CARD_NOT_FOUND: 'الكارت غير موجود. راجع الرمز وحاول تاني.',
  DUPLICATE_INVOICE: 'الفاتورة دي اتسجّلت قبل كده.',
  NO_ELIGIBLE_ITEMS: 'الفاتورة ما فيهاش مشروبات مؤهّلة للدورة الحالية.',
  REWARD_UNAVAILABLE: 'المكافأة اتصرفت أو غير متاحة.',
  INELIGIBLE_REWARD: 'الصنف ده مش ضمن الهدايا المتاحة.'
};

export async function showLoyalty(app, client) {
  const screen = location.pathname.split('/')[1];
  const testing = import.meta.env.DEV && new URLSearchParams(location.search).has('demo');
  const suffix = testing ? '?demo' : '';
  const data = await fetch('/menu-data.json').then(r => {
    if (!r.ok) throw Error('Catalog unavailable');
    return r.json();
  });
  const names = new Map(data.map(x => [x.id,x.ar]));
  const beverages = data.filter(x => ['hot','cold','filter-hot','filter-cold'].includes(x.category));
  let api;
  if (testing) { const demo = await import('./loyalty-demo.js'); api = demo.demoApi; }
  else api = async (action, payload = {}) => {
    const {data,error} = await client.rpc('medrak_loyalty_action',{action_name:action,payload});
    if (error) throw Error(error.message);
    return data;
  };
  const caption = screen === 'loyalty' ? 'كارت مدراك' : screen === 'cashier' ? 'كاشير مدراك' : 'إعدادات الولاء';
  app.innerHTML = `<main class="wrap loyalty admin">
    <header class="mast"><a href="/"><img src="/images/logo.png" alt="مدراك"></a>
      <a href="/menu/">المنيو</a></header>
    <h1>${caption}</h1>
    ${testing ? `<p class="notice">تجربة على نفس المتصفح · بيانات الاختبار</p>
      <nav aria-label="شاشات الاختبار"><a href="/loyalty/${suffix}">كارت العميل</a>
      <a href="/cashier/${suffix}">الكاشير</a><a href="/loyalty-settings/${suffix}">الإعدادات</a></nav>` : ''}
    <p id="loyalty-status" role="status"></p><div id="loyalty-panel"></div>
  </main>`;
  const panel = app.querySelector('#loyalty-panel');
  const status = app.querySelector('#loyalty-status');
  const say = message => { status.textContent = message; };
  const errorText = error => faults[error.message] ?? 'تعذّر تنفيذ العملية. جرّب مرة تانية.';
  const task = async (button, action) => {
    button.disabled = true;
    say('');
    try { await action(); }
    catch (error) { say(errorText(error)); }
    finally { button.disabled = false; }
  };
  const key = 'medrak-card-v1' + (testing ? '-demo' : '');
  let memberKey = localStorage.getItem(key);
  const rewardDescription = reward => reward.gifts.map(id => names.get(id) ?? id).join('، ');

  async function cardScreen(state) {
    if (!state) {
      panel.innerHTML = '<p>اجمع ختمًا لكل مشروب مؤهّل واستبدل مكافأتك عند الكاشير.</p><button id="join-card">انضم إلى كارت مدراك</button>';
      const button = panel.querySelector('#join-card');
      button.onclick = () => task(button, async () => {
        const result = await api('join');
        memberKey = result.viewKey;
        localStorage.setItem(key,memberKey);
        await cardScreen(result);
      });
      return;
    }
    panel.innerHTML = `<article class="loyalty-card"><h2>أختامك</h2>
      <p><strong>${state.stamps} / ${state.target}</strong></p>
      <progress max="${state.target}" value="${state.stamps}" aria-label="تقدّم الأختام"></progress>
      <p>${state.rewards.length ? 'عندك '+state.rewards.length+' مكافأة متاحة.' : 'ورّي الكود للكاشير بعد الدفع.'}</p>
      <img id="loyalty-qr" alt="رمز كارت مدراك للكاشير" width="176" height="176">
      <details><summary>رقم الكارت</summary><code dir="ltr">${esc(state.card)}</code></details>
      </article>
      ${state.rewards.map(x=>`<p>الهدية متاحة من: ${esc(rewardDescription(x))}</p>`).join('')}
      <div class="loyalty-actions"><button id="refresh-card">تحديث الرصيد</button></div>
      <p>الحفظ في Apple Wallet وGoogle Wallet هيتفعّل بعد تجهيز حسابات الإصدار.</p>`;
    panel.querySelector('#loyalty-qr').src = await QRCode.toDataURL('medrak:' + state.card,{width:352,margin:3});
    const refresh = panel.querySelector('#refresh-card');
    refresh.onclick = () => task(refresh,async()=>cardScreen(await api('view',{viewKey:memberKey})));
  }

  if (screen === 'loyalty') {
    await cardScreen(memberKey ? await api('view',{viewKey:memberKey}) : null);
    return;
  }
  if (!testing) {
    const {data:{session}} = await client.auth.getSession();
    if (!session) {
      panel.innerHTML = '<p>سجّل دخولك بحساب الموظف.</p><form class="login"><label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" required></label><button>إرسال رابط الدخول</button></form>';
      panel.querySelector('form').onsubmit = e => {
        e.preventDefault();
        const email = new FormData(e.currentTarget).get('email');
        task(e.submitter,async()=>{
          const {error}=await client.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.origin+'/admin/'}});
          if(error) throw error;
          say('راجع بريدك. بعد فتح الرابط ارجع لصفحة الكاشير.');
        });
      };
      return;
    }
  }
  const access = await api('staff');
  if (screen === 'loyalty-settings') {
    if (!access.canConfigure) throw Error('ADMIN_ACCESS_REQUIRED');
    const rule = await api('rule');
    const choices = (field, list) => beverages.map(i => `<label class="check">
      <input type="checkbox" name="${field}" value="${esc(i.id)}" ${list.includes(i.id)?'checked':''}> ${esc(i.ar)}</label>`).join('');
    panel.innerHTML = `<form class="loyalty-form"><label>الأختام المطلوبة<input name="target" type="number" min="2" max="30" value="${rule.target}" required></label>
      <fieldset><legend>مشروبات بتكسب ختم</legend>${choices('eligible',rule.eligible)}</fieldset>
      <fieldset><legend>قائمة الهدايا</legend>${choices('gifts',rule.gifts)}</fieldset>
      <p>التعديل يطبّق على الدورات الجديدة.</p><button>حفظ القاعدة</button></form>`;
    panel.querySelector('form').onsubmit = e => {
      e.preventDefault();const values=new FormData(e.currentTarget);
      task(e.submitter,async()=>{
        if(!values.getAll('eligible').length||!values.getAll('gifts').length){say('اختار مشروب مؤهّل وهدية واحدة على الأقل.');return;}
        await api('configure',{target:Number(values.get('target')),eligible:values.getAll('eligible'),gifts:values.getAll('gifts')});
        say('اتحفظت القاعدة للدورات الجديدة.');
      });
    };
    return;
  }

  let selectedCard;
  panel.innerHTML = `<form id="lookup" class="loyalty-form"><label>رقم الكارت أو رمز QR
    <input name="card" autocomplete="off" dir="ltr" required></label>
    <div class="loyalty-actions"><button>عرض الكارت</button><button id="scan" type="button">مسح بالكاميرا</button></div>
    </form><video id="scan-video" playsinline muted hidden></video><section id="cashier-card"></section>`;
  const view=panel.querySelector('#cashier-card'), lookup=panel.querySelector('#lookup');
  const openCard = async raw => {
    const code=raw.trim().replace(/^medrak:/i,'');
    if(!cardFormat.test(code)) throw Error('CARD_NOT_FOUND');
    selectedCard=await api('lookup',{card:code});draw();
  };
  lookup.onsubmit = e => {e.preventDefault();stopScan();selectedCard=null;view.replaceChildren();task(e.submitter,()=>openCard(lookup.elements.card.value));};
  const video=panel.querySelector('#scan-video'), scan=panel.querySelector('#scan');
  let stream, frame;
  const stopScan = () => {
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track=>track.stop());
    stream=null;video.srcObject=null;video.hidden=true;scan.textContent='مسح بالكاميرا';
  };
  addEventListener('pagehide',stopScan,{once:true});
  scan.onclick = () => {
    if(stream){stopScan();return;}
    task(scan,async()=>{
      try {
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        video.srcObject=stream;video.hidden=false;await video.play();scan.textContent='إيقاف الكاميرا';
      } catch {stopScan();say('الكاميرا غير متاحة. اكتب رقم الكارت يدويًا.');return;}
      const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
      const tick=()=>{
        if(video.readyState>=2 && video.videoWidth && ctx){
          canvas.width=Math.min(600,video.videoWidth);canvas.height=Math.round(canvas.width*video.videoHeight/video.videoWidth);
          ctx.drawImage(video,0,0,canvas.width,canvas.height);
          const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
          const result=jsQR(pixels.data,pixels.width,pixels.height,{inversionAttempts:'dontInvert'});
          if(result?.data.startsWith('medrak:')){
            stopScan();lookup.elements.card.value=result.data;lookup.requestSubmit(lookup.querySelector('button'));return;
          }
        }
        frame=requestAnimationFrame(tick);
      };
      frame=requestAnimationFrame(tick);
    });
  };
  function draw() {
    const card=selectedCard;
    const orderOptions=card.eligible.map(id=>`<option value="${esc(id)}">${esc(names.get(id)??id)}</option>`).join('');
    view.innerHTML = `<h2>الرصيد ${card.stamps} / ${card.target}</h2>
      <form id="stamp" class="loyalty-form"><label>رقم الفاتورة<input name="invoice" maxlength="80" required></label>
       <div id="purchase-lines" class="loyalty-form"></div>
       <div class="loyalty-actions"><button id="add-line" type="button">إضافة مشروب</button><button>تسجيل الأختام</button></div>
      </form>
      ${card.rewards.map((r,i)=>`<form class="loyalty-form reward" data-index="${i}"><label>هدية متاحة
        <select name="item" required>${r.gifts.map(id=>`<option value="${esc(id)}">${esc(names.get(id)??id)}</option>`).join('')}</select></label>
        <button>صرف المكافأة</button></form>`).join('')}`;
    const lines=view.querySelector('#purchase-lines');
    const addLine=()=>{
      if(lines.children.length>=30)return;
      lines.insertAdjacentHTML('beforeend',`<div class="pair"><label>المشروب<select name="item" required>${orderOptions}</select></label>
        <label>العدد<input name="quantity" type="number" min="1" max="30" value="1" required></label></div>`);
    };
    addLine();view.querySelector('#add-line').onclick=addLine;
    view.querySelector('#stamp').onsubmit=e=>{
      e.preventDefault();const f=new FormData(e.currentTarget);
      const lines=f.getAll('item').map((item,i)=>({item,quantity:Number(f.getAll('quantity')[i])}));
      task(e.submitter,async()=>{
        const next=await api('stamp',{card:card.card,invoice:f.get('invoice'),lines});
        selectedCard=next;say('اتسجّل '+next.added+' ختم.');draw();
      });
    };
    view.querySelectorAll('.reward').forEach(form=>form.onsubmit=e=>{
      e.preventDefault();const item=new FormData(form).get('item'),reward=card.rewards[Number(form.dataset.index)];
      task(e.submitter,async()=>{
        selectedCard=await api('redeem',{card:card.card,reward:reward.id,item});say('اتصرفت المكافأة.');draw();
      });
    });
  }
}
