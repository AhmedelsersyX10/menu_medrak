const key='medrak-loyalty-preview';
const initial={target:6,eligible:['MAHbeSXE8nY','MAHbeYznl88','MAHbeTLsXgI','MAHbeYf-HCk','MAHbeVZuTDM'],gifts:['MAHbeSXE8nY','MAHbeYznl88']};
function run(action,payload={}){
  const data=JSON.parse(localStorage.getItem(key)??'null')??{current:initial,cards:[],receipts:[]};
  const save=()=>localStorage.setItem(key,JSON.stringify(data));
  const state=card=>card?{card:card.card,stamps:card.stamps,target:(card.rule??data.current).target,eligible:(card.rule??data.current).eligible,rewards:card.rewards.filter(r=>!r.redeemed)}:null;
  const fail=code=>{throw Error(code)};
  if(action==='staff')return {canConfigure:true};
  if(action==='rule')return data.current;
  if(action==='configure'){data.current=payload;save();return payload;}
  if(action==='join'){
    const card={card:crypto.randomUUID(),viewKey:crypto.randomUUID(),stamps:0,rewards:[]};
    data.cards.push(card);save();return {...state(card),viewKey:card.viewKey};
  }
  if(action==='view')return state(data.cards.find(c=>c.viewKey===payload.viewKey));
  const card=data.cards.find(c=>c.card===payload.card);
  if(!card)fail('CARD_NOT_FOUND');
  if(action==='lookup')return state(card);
  if(action==='redeem'){
    const reward=card.rewards.find(r=>r.id===payload.reward&&!r.redeemed);
    if(!reward)fail('REWARD_UNAVAILABLE');
    if(!reward.gifts.includes(payload.item))fail('INELIGIBLE_REWARD');
    reward.redeemed=true;save();return state(card);
  }
  if(action!=='stamp')fail('UNKNOWN_ACTION');
  const invoice=payload.invoice.trim().toUpperCase();
  if(!invoice)fail('INVALID_PURCHASE');
  if(data.receipts.includes(invoice))fail('DUPLICATE_INVOICE');
  let added=0;
  for(const {item,quantity} of payload.lines){
    for(let i=0;i<quantity;i++){
      const rule=card.rule??data.current;
      if(!rule.eligible.includes(item))continue;
      card.rule=rule;added++;card.stamps++;
      if(card.stamps===rule.target){
        card.rewards.push({id:crypto.randomUUID(),gifts:rule.gifts});card.stamps=0;card.rule=null;
      }
    }
  }
  if(!added)fail('NO_ELIGIBLE_ITEMS');
  data.receipts.push(invoice);save();return {...state(card),added};
}
export async function demoApi(action,payload){
  return navigator.locks? navigator.locks.request(key,()=>run(action,payload)):run(action,payload);
}
