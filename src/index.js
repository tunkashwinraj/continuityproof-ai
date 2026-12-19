import {makeResolver} from '@forge/resolver';
import {service} from './services/live.js';
import {atlassian} from './platform/atlassian.js';
import {DomainError,pageId,projectKey,templates} from './domain/engine.js';
const handlers={};
function define(name,fn){
  handlers[name]=async ({payload,context})=>{
    try{
      const who=await service.actor();
      if(context?.accountId&&context.accountId!==who)throw new DomainError('Authenticated request context does not match Jira identity.','FORBIDDEN');
      const data=await fn(payload||{},who,context||{});
      return {ok:true,data};
    }catch(e){
      return {ok:false,error:{code:e.code||('HTTP_'+(e.status||'UNAVAILABLE')),message:e instanceof DomainError||e.name==='ApiError'?e.message:'The request could not be completed. Check the Atlassian connection and try again.'}};
    }
  };
}
define('bootstrap',async()=>({...await service.bootstrap(),templates}));
define('projects',()=>atlassian.projects());
define('projectMeta',async p=>({project:await atlassian.project(projectKey(p.projectKey)),statuses:await atlassian.statuses(projectKey(p.projectKey))}));
define('people',p=>atlassian.people(String(p.query||'').trim()));
define('inspectPage',p=>atlassian.page(pageId(p.policyId)));
define('inspectIssue',async p=>{const i=await atlassian.issue(p.issueKey);return {key:i.key,statusId:String(i.fields.status.id),statusName:i.fields.status.name};});
define('getContract',(p,w)=>service.get(p.id,w));
define('draft',(p,w)=>service.draft(p,w));
define('approve',(p,w)=>service.approve(p.id,p.revision,w));
define('fixture',(p,w)=>service.createFixture(p.id,p.requestId,p.confirm,w));
define('preflight',(p,w)=>service.preflight(p.id,p.fixtureId,w));
define('execute',(p,w)=>service.execute(p.id,p.fixtureId,p.confirm,w));
define('remediate',(p,w)=>service.remediate(p.id,p.runId,p.checkId,p.confirm,w));
define('graph',(p,w,c)=>service.graph(p.id,c.cloudId,w));
define('discoverGraph',(p,w,c)=>service.discoverGraph(p.policyId,c.cloudId,w));
export const handler=makeResolver(handlers);
