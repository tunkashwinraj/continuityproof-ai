import {service} from '../services/live.js';
async function authorized(fn){
  try{const actor=await service.actor();return await fn(actor);}
  catch(e){return {status:'UNKNOWN',message:'The invoking identity or evidence could not be verified. Use the app with your own authorized account.'}}
}
export const listReadiness=()=>authorized(async who=>({items:(await service.list(who)).map(x=>({id:x.contract.id,title:x.contract.title,revision:x.contract.revision,status:x.current.status,reason:x.current.reason,latest:x.latest})),note:'Only participant-visible contracts; no data outside invoking user permissions.'}));
export const getReadiness=(p)=>authorized(async who=>{const x=await service.get(p.contractId,who);return {contractId:x.contract.id,title:x.contract.title,revision:x.contract.revision,current:x.current,latest:x.latest,note:'Scoped synthetic verification only; missing or outdated evidence never proves readiness.'};});
export const proposeContract=(p)=>authorized(who=>service.proposal(p.policyId,p.scenario,who));
