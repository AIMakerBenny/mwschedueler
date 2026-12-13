// One-time catalogue data migration approved by the administrator.
export const EMOTE_AI_CREDIT='본 이미지는 날림인생 작가님의 원본 작품을 바탕으로 AI 기술을 활용해 제작한 움짤입니다.';
export function migrateExistingEmoteCredit(state){
 if(state.emoteAiCreditMigration===1)return state;
 let changed=false;
 const items=state.items.map(item=>{
  if(item.category!=='emote')return item;
  const existing=String(item.description??'');
  if(existing.includes(EMOTE_AI_CREDIT))return item;
  changed=true;
  return {...item,description:existing.trim()?existing+'\n\n'+EMOTE_AI_CREDIT:EMOTE_AI_CREDIT};
 });
 return {...state,items,emoteAiCreditMigration:1,version:changed?crypto.randomUUID():state.version};
}
